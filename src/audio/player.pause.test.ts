import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AudioPlayer } from "./player.js";
import { createOpusEncoder, PCM_FRAME_BYTES } from "./encoder.js";
import type { Logger } from "../logger.js";

const logger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
} as unknown as Logger;

type PlayerInternals = {
  state: "idle" | "playing" | "paused";
  pcmBuffer: Buffer;
  currentSongDuration: number;
  startFrameLoop(): void;
};

/** A full-volume sine wave so Opus frames have a measurable decoded peak. */
function makeTone(frames: number): Buffer {
  const pcm = Buffer.alloc(frames * PCM_FRAME_BYTES);
  for (let sample = 0; sample < pcm.length / 2; sample++) {
    const value = Math.round(
      Math.sin((2 * Math.PI * 440 * sample) / 48000) * 8000,
    );
    pcm.writeInt16LE(value, sample * 2);
  }
  return pcm;
}

/**
 * Avoid spawning ffmpeg: the frame loop only needs buffered PCM to exercise
 * pause/resume scheduling and the transport envelope.
 */
function createPrimedPlayer(): AudioPlayer {
  const player = new AudioPlayer(logger);
  const internals = player as unknown as PlayerInternals;
  internals.state = "playing";
  internals.pcmBuffer = makeTone(80);
  internals.currentSongDuration = 30;
  internals.startFrameLoop();
  return player;
}

function decodePeaks(frames: Buffer[]): number[] {
  const decoder = createOpusEncoder();
  return frames.map((frame) => {
    const pcm = decoder.decode(frame);
    let peak = 0;
    for (let offset = 0; offset < pcm.length; offset += 2) {
      peak = Math.max(peak, Math.abs(pcm.readInt16LE(offset)));
    }
    return peak;
  });
}

describe("AudioPlayer pause transport envelope", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("holds the new position silently when seeking while paused", () => {
    const player = createPrimedPlayer();
    Object.assign(player, { currentUrl: "test:audio" });
    vi.spyOn(player, "play").mockImplementation((url, offset, duration) => {
      player.stop();
      Object.assign(player, {
        currentUrl: url, seekOffset: offset, currentSongDuration: duration,
        pcmBuffer: makeTone(80), state: "playing",
      });
      (player as unknown as PlayerInternals).startFrameLoop();
    });
    const frame = vi.fn();
    player.on("frame", frame);
    player.pause();
    player.seek(12.5);
    vi.advanceTimersByTime(400);
    expect(player.getState()).toBe("paused");
    expect(frame).not.toHaveBeenCalled();
    expect(player.getElapsed()).toBe(12.5);
    player.resume();
    vi.advanceTimersByTime(300);
    expect(player.getElapsed()).toBeGreaterThan(12.5);
    player.stop();
    expect(player.seek(1)).toBe(false);
  });

  it("fades out, ends with silence frames, then stops sending packets", () => {
    const player = createPrimedPlayer();
    const frames: Buffer[] = [];
    player.on("frame", (frame: Buffer) => frames.push(Buffer.from(frame)));

    vi.advanceTimersByTime(20);
    expect(frames).toHaveLength(1);

    player.pause();
    expect(player.getState()).toBe("paused");

    // Five 20ms frames fade the buffered music out.
    vi.advanceTimersByTime(100);
    expect(frames).toHaveLength(6);

    // Four explicit silence frames let the receiver's decoder settle to zero.
    vi.advanceTimersByTime(80);
    expect(frames).toHaveLength(10);

    vi.advanceTimersByTime(400);
    expect(frames).toHaveLength(10);

    const peaks = decodePeaks(frames);
    expect(peaks[0]).toBeGreaterThan(500);
    expect(peaks[5]).toBeLessThan(peaks[1]);
    // The encoder needs one frame to settle to zero after the fade.
    expect(peaks[6]).toBeLessThan(peaks[0] * 0.1);
    for (const peak of peaks.slice(7)) {
      expect(peak).toBeLessThan(32);
    }
  });

  it("pre-rolls silence on resume, fades back in, and keeps the 20ms cadence", () => {
    const player = createPrimedPlayer();
    const frames: Buffer[] = [];
    const frameTimes: number[] = [];
    player.on("frame", (frame: Buffer) => {
      frames.push(Buffer.from(frame));
      frameTimes.push(performance.now());
    });

    vi.advanceTimersByTime(20);
    player.pause();
    vi.advanceTimersByTime(180);
    expect(frames).toHaveLength(10);

    player.resume();
    expect(player.getState()).toBe("playing");

    // Three warm-up silence frames before audio is resumed.
    vi.advanceTimersByTime(60);
    expect(frames).toHaveLength(13);

    // Five frames ramp the music back from zero to the configured volume.
    vi.advanceTimersByTime(100);
    expect(frames).toHaveLength(18);

    const peaks = decodePeaks(frames);
    const baseline = peaks[0];
    for (const peak of peaks.slice(10, 13)) {
      expect(peak).toBeLessThan(32);
    }
    expect(peaks[13]).toBeLessThan(baseline * 0.5);
    expect(peaks[17]).toBeGreaterThan(baseline * 0.6);

    // No burst/catch-up frames: every emitted frame is 20ms after the previous.
    for (let index = 1; index < frameTimes.length; index++) {
      expect(frameTimes[index] - frameTimes[index - 1]).toBe(20);
    }
  });

  it("continues the ramp from the current gain across rapid pause/resume", () => {
    const player = createPrimedPlayer();
    const frames: Buffer[] = [];
    player.on("frame", (frame: Buffer) => frames.push(Buffer.from(frame)));

    vi.advanceTimersByTime(20);
    player.pause();
    vi.advanceTimersByTime(60);
    expect(frames).toHaveLength(4);

    // Resume before the five-frame fade-out has finished.
    player.resume();
    vi.advanceTimersByTime(160);
    expect(frames).toHaveLength(12);

    const peaks = decodePeaks(frames);
    expect(peaks[4]).toBeGreaterThan(peaks[0] * 0.2);
    expect(peaks[4]).toBeLessThan(peaks[0] * 0.6);
    expect(peaks[11]).toBeGreaterThan(peaks[0] * 0.7);
    for (let index = 5; index <= 11; index++) {
      expect(peaks[index]).toBeGreaterThanOrEqual(peaks[index - 1] - 50);
    }
  });
});
