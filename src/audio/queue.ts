import { randomUUID } from "node:crypto";
import type { Song } from "../music/provider.js";

export enum PlayMode {
  Sequential = "seq",
  Loop = "loop",
  Random = "random",
  RandomLoop = "rloop",
}

export interface QueuedSong extends Song {
  url?: string;
  requestedBy?: string;
  requestedAt?: number;
}

// History tracks individual requests, even for repeated copies of the same song.
interface Entry {
  id: string;
  song: QueuedSong;
  priority: boolean;
}

function makeEntry(song: QueuedSong, requestedBy: string | undefined, requestedAt: number, priority = false): Entry {
  const { id, name, artist, album, platform, coverUrl, duration } = song;
  return {
    id: randomUUID(),
    song: { id, name, artist, album, platform, coverUrl, duration, requestedBy, requestedAt },
    priority,
  };
}

export class PlayQueue {
  private entries: Entry[] = [];
  private currentIndex = -1;
  private mode: PlayMode = PlayMode.Sequential;
  private played = new Set<Entry>();
  private history: Entry[] = [];
  private forwardStack: Entry[] = [];
  private static readonly HISTORY_LIMIT = 50;

  private pushHistory(): void {
    const current = this.entries[this.currentIndex];
    if (!current) return;
    this.history.push(current);
    if (this.history.length > PlayQueue.HISTORY_LIMIT) this.history.shift();
  }

  isRandom(): boolean {
    return this.mode === PlayMode.Random || this.mode === PlayMode.RandomLoop;
  }

  add(song: QueuedSong, requestedBy?: string, requestedAt = Date.now()): number {
    this.entries.push(makeEntry(song, requestedBy, requestedAt));
    return this.entries.length - 1;
  }

  addMany(songs: QueuedSong[], requestedBy?: string, requestedAt = Date.now()): void {
    for (const song of songs) this.add(song, requestedBy, requestedAt);
  }

  addNext(song: QueuedSong, requestedBy?: string, requestedAt = Date.now()): number {
    if (this.currentIndex < 0) return this.add(song, requestedBy, requestedAt);
    const index = this.currentIndex + 1;
    this.entries.splice(index, 0, makeEntry(song, requestedBy, requestedAt, true));
    return index;
  }

  remove(index: number): QueuedSong | null {
    if (!this.entries[index]) return null;
    const [removed] = this.entries.splice(index, 1);
    if (index <= this.currentIndex) this.currentIndex--;
    this.played.delete(removed);
    this.history = this.history.filter(entry => entry !== removed);
    this.forwardStack = this.forwardStack.filter(entry => entry !== removed);
    return removed.song;
  }

  clear(): void {
    this.entries = [];
    this.currentIndex = -1;
    this.played.clear();
    this.history = [];
    this.forwardStack = [];
  }

  private select(index: number): QueuedSong {
    this.currentIndex = index;
    const entry = this.entries[index];
    entry.priority = false;
    this.played.add(entry);
    return entry.song;
  }

  play(): QueuedSong | null {
    if (this.isEmpty()) return null;
    this.history = [];
    this.forwardStack = [];
    this.played.clear();
    return this.select(0);
  }

  playAt(index: number): QueuedSong | null {
    if (!this.entries[index]) return null;
    this.pushHistory();
    this.played.clear();
    this.forwardStack = [];
    return this.select(index);
  }

  next(): QueuedSong | null {
    if (this.isEmpty()) return null;
    let nextIndex = this.currentIndex + 1;
    if (this.isRandom()) {
      nextIndex = this.randomNextIndex();
      if (nextIndex < 0) return null;
    } else if (nextIndex >= this.entries.length) {
      if (this.mode === PlayMode.Sequential) return null;
      nextIndex = 0;
    }
    this.pushHistory();
    return this.select(nextIndex);
  }

  private randomNextIndex(): number {
    const priority = this.entries.findIndex(entry => entry.priority);
    if (priority >= 0) return priority;
    while (this.forwardStack.length) {
      const target = this.forwardStack.pop()!;
      if (target !== this.entries[this.currentIndex]) return this.entries.indexOf(target);
    }

    // Draw without replacement. At the start of a new cycle, avoid an
    // immediate repeat but keep that track eligible for the rest of the cycle.
    let candidates = this.entries.filter(entry => !this.played.has(entry));
    if (!candidates.length) {
      if (this.mode === PlayMode.Random) return -1;
      this.played.clear();
      if (this.entries.length === 1) return 0;
      candidates = this.entries.filter((_, i) => i !== this.currentIndex);
    }
    return this.entries.indexOf(candidates[Math.floor(Math.random() * candidates.length)]);
  }

  prev(): QueuedSong | null {
    if (this.isEmpty()) return null;
    const previous = this.history.pop();
    if (previous) {
      const current = this.entries[this.currentIndex];
      if (this.isRandom() && current && this.forwardStack.length < PlayQueue.HISTORY_LIMIT) {
        this.forwardStack.push(current);
        this.played.delete(current);
      }
      return this.select(this.entries.indexOf(previous));
    }
    if (this.isRandom()) return null;
    if (this.currentIndex > 0) return this.select(this.currentIndex - 1);
    return this.mode === PlayMode.Loop ? this.select(this.entries.length - 1) : null;
  }

  current(): QueuedSong | null {
    return this.entries[this.currentIndex]?.song ?? null;
  }

  list(): QueuedSong[] {
    return this.entries.map(entry => entry.song);
  }

  entryIdAt(index: number): string | undefined {
    return this.entries[index]?.id;
  }

  items() {
    return this.entries.map((entry, index) => {
      const { url: _url, ...song } = entry.song;
      const pending = this.isRandom() ? !this.played.has(entry) : index > this.currentIndex;
      return { ...song, entryId: entry.id, pending, priority: pending && entry.priority };
    });
  }

  size(): number {
    return this.entries.length;
  }

  isEmpty(): boolean {
    return this.entries.length === 0;
  }

  getMode(): PlayMode {
    return this.mode;
  }

  setMode(mode: PlayMode): void {
    this.mode = mode;
    this.played.clear();
    this.history = [];
    this.forwardStack = [];
    if (this.currentIndex >= 0) this.played.add(this.entries[this.currentIndex]);
  }

  getCurrentIndex(): number {
    return this.currentIndex;
  }

  unplayedCount(): number {
    return this.entries.length - this.played.size;
  }
}
