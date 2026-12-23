<template>
  <div class="detail-page">
    <button type="button" class="back-link" @click="$router.back()">
      <Icon icon="mdi:arrow-left" aria-hidden="true" />
      返回
    </button>

    <div v-if="loading" class="hero-skeleton" aria-busy="true" aria-label="正在加载详情">
      <div class="skeleton-cover" />
      <div class="skeleton-copy">
        <div class="skeleton-block tag" /><div class="skeleton-block title" />
        <div class="skeleton-block line" /><div class="skeleton-block line short" />
        <div class="skeleton-block button" />
      </div>
    </div>

    <div v-else-if="loadFailed" class="state-panel" role="alert">
      <Icon icon="mdi:cloud-alert-outline" />
      <h1>{{ kindLabel }}加载失败</h1>
      <p>无法获取{{ kindLabel }}详情或歌曲列表，请检查连接后重试。</p>
      <div class="state-actions">
        <button type="button" class="btn-primary" @click="loadDetail">重试</button>
        <RouterLink to="/" class="btn-secondary">返回发现</RouterLink>
      </div>
    </div>

    <div v-else-if="!playlist" class="state-panel" role="status">
      <Icon icon="mdi:music-off" />
      <h1>{{ kindLabel }}不存在</h1>
      <p>这个{{ kindLabel }}可能已被删除或设为私密，当前无法显示歌曲。</p>
      <RouterLink to="/" class="btn-secondary">返回发现</RouterLink>
    </div>

    <template v-else>
      <section class="playlist-hero" :aria-label="`${kindLabel}信息`">
        <CoverArt :url="playlist.coverUrl" :size="208" :radius="12" class="hero-cover" />
        <div class="playlist-meta">
          <span class="kind-badge">{{ kindLabel }}</span>
          <h1 class="playlist-title">{{ playlist.name }}</h1>
          <p v-if="playlist.description" class="playlist-desc" :title="playlist.description">{{ playlist.description }}</p>
          <p class="playlist-stats">{{ songs.length }} 首歌曲</p>
          <button type="button" class="btn-primary play-all-btn" :disabled="playingAll || songs.length === 0" @click="playAll">
            <Icon :icon="playingAll ? 'mdi:loading' : 'mdi:play'" :class="{ spinning: playingAll }" aria-hidden="true" />
            {{ playingAll ? '正在准备播放' : '播放全部' }}
          </button>
        </div>
      </section>

      <section class="song-section" aria-labelledby="song-list-title">
        <div class="section-head">
          <h2 id="song-list-title">歌曲列表</h2>
          <span>{{ songs.length }} 首</span>
        </div>
        <div v-if="songs.length === 0" class="inline-empty" role="status">
          <Icon icon="mdi:music-note-off-outline" />
          <span>这个{{ kindLabel }}暂时没有可播放的歌曲。</span>
        </div>
        <div v-else class="song-panel">
          <SongCard
            v-for="(song, i) in songs"
            :key="`${song.platform}-${song.id}-${i}`"
            :song="song"
            :index="i + 1"
            :active="store.currentSong?.id === song.id"
            @play="store.playSong(song)"
            @playNext="store.playNextSong(song)"
            @add="store.addSong(song)"
          />
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { Icon } from '@iconify/vue';
import axios from 'axios';
import { usePlayerStore, type Song } from '../stores/player.js';
import CoverArt from '../components/CoverArt.vue';
import SongCard from '../components/SongCard.vue';

interface PlaylistDetail {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  songCount: number;
}

const store = usePlayerStore();
const route = useRoute();
const kind = (route.meta.kind as string) ?? 'playlist';
const kindLabel = computed(() => (kind === 'album' ? '专辑' : '歌单'));

const playlist = ref<PlaylistDetail | null>(null);
const songs = ref<Song[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const playingAll = ref(false);

async function playAll() {
  if (playingAll.value) return;
  const id = route.params.id as string;
  const platform = (route.query.platform as string) || 'netease';
  playingAll.value = true;
  try {
    if (kind === 'album') await store.playAlbum(id, platform);
    else await store.playPlaylist(id, platform);
  } finally {
    playingAll.value = false;
  }
}

async function loadDetail() {
  const id = route.params.id as string;
  const platform = (route.query.platform as string) || 'netease';
  const detailUrl = kind === 'album' ? `/api/music/album/${id}/detail` : `/api/music/playlist/${id}/detail`;
  const songsUrl = kind === 'album' ? `/api/music/album/${id}` : `/api/music/playlist/${id}`;

  loading.value = true;
  loadFailed.value = false;
  playlist.value = null;
  songs.value = [];
  try {
    const [detailRes, songsRes] = await Promise.allSettled([
      axios.get(detailUrl, { params: { platform } }),
      axios.get(songsUrl, { params: { platform } }),
    ]);
    const detail = detailRes.status === 'fulfilled' ? detailRes.value.data?.playlist : null;
    const songList: Song[] = songsRes.status === 'fulfilled' && Array.isArray(songsRes.value.data?.songs)
      ? songsRes.value.data.songs
      : [];

    if (detail) {
      playlist.value = detail;
    } else if (songList.length > 0) {
      const fallbackName = kind === 'album' ? (songList[0]?.album || '专辑') : '歌单';
      playlist.value = {
        id,
        name: fallbackName,
        description: '',
        coverUrl: songList[0]?.coverUrl ?? '',
        songCount: songList.length,
      };
    } else {
      // Both requests failed means the detail cannot be shown reliably.
      // One failed request plus an empty successful list is a true empty state.
      loadFailed.value = detailRes.status === 'rejected' && songsRes.status === 'rejected';
      if (detailRes.status === 'rejected') {
        console.error('Failed to load detail:', (detailRes.reason as { response?: { status?: number }; message?: string })?.response?.status, (detailRes.reason as { message?: string })?.message);
      }
    }
    songs.value = songList;
  } finally {
    loading.value = false;
  }
}

onMounted(loadDetail);
</script>

<style lang="scss" scoped>
.detail-page { max-width: 1280px; margin: 0 auto; }
.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  margin: -8px 0 12px -4px;
  padding: 0 4px;
  color: var(--text-body);
  font-size: 13px;
}
.back-link:hover { color: var(--text-strong); }
.back-link :deep(svg) { font-size: 18px; }

.playlist-hero {
  display: flex;
  align-items: flex-start;
  gap: 30px;
  margin-bottom: 32px;
  padding: 26px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
}
.hero-cover { flex-shrink: 0; }
.playlist-meta { display: flex; flex: 1; flex-direction: column; align-items: flex-start; min-width: 0; padding: 4px 0; }
.kind-badge {
  display: inline-flex;
  padding: 3px 9px;
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  color: var(--text-body);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
}
.playlist-title {
  max-width: 100%;
  margin-top: 10px;
  color: var(--text-strong);
  font-size: clamp(25px, 2.5vw, 38px);
  font-weight: 700;
  line-height: 1.24;
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
}
.playlist-desc {
  display: -webkit-box;
  max-width: 760px;
  margin-top: 12px;
  overflow: hidden;
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.75;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}
.playlist-stats { margin-top: 12px; color: var(--text-body); font-size: 13px; }
.play-all-btn { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; margin-top: auto; padding: 0 24px; }
.play-all-btn :deep(svg) { font-size: 20px; }
.play-all-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.spinning { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.song-section { margin-bottom: 24px; }
.section-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.section-head h2 { font-size: 19px; }
.section-head > span { color: var(--text-body); font-size: 13px; }
.song-panel {
  overflow: visible;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}
.song-panel > :deep(.song-card:first-child) { border-radius: var(--radius-md) var(--radius-md) 0 0; }
.song-panel > :deep(.song-card:last-child) { border-radius: 0 0 var(--radius-md) var(--radius-md); }
.song-panel > :deep(.song-card:only-child) { border-radius: var(--radius-md); }
.inline-empty { display: flex; align-items: center; gap: 10px; padding: 22px 20px; border: 1px dashed var(--border-subtle); border-radius: var(--radius-md); color: var(--text-body); font-size: 13px; }
.inline-empty :deep(svg) { font-size: 24px; }

.state-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 760px;
  margin: 26px 0;
  padding: 54px 24px;
  border: 1px dashed var(--border-subtle);
  border-radius: var(--radius-lg);
  text-align: center;
}
.state-panel > :first-child { margin-bottom: 14px; color: var(--text-muted); font-size: 46px; }
.state-panel h1 { font-size: 23px; }
.state-panel p { max-width: 470px; margin-top: 8px; color: var(--text-body); font-size: 13px; line-height: 1.8; }
.state-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 20px; }
.state-panel > a { display: inline-flex; align-items: center; min-height: 44px; margin-top: 20px; padding: 0 18px; border: 1px solid var(--text-muted); border-radius: var(--radius-sm); color: var(--text-body); font-size: 13px; }
.state-panel > a:hover { border-color: var(--accent-soft); color: var(--text-strong); }

.hero-skeleton {
  display: flex;
  gap: 30px;
  padding: 26px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
}
.skeleton-cover { width: 208px; height: 208px; flex-shrink: 0; border-radius: 12px; background: var(--bg-elevated); animation: pulse 1.4s ease-in-out infinite alternate; }
.skeleton-copy { flex: 1; padding-top: 8px; }
.skeleton-block { background: var(--bg-elevated); border-radius: 5px; animation: pulse 1.4s ease-in-out infinite alternate; }
.skeleton-block.tag { width: 48px; height: 20px; border-radius: 999px; }
.skeleton-block.title { width: 56%; height: 32px; margin-top: 16px; }
.skeleton-block.line { width: 76%; height: 12px; margin-top: 16px; }
.skeleton-block.short { width: 36%; margin-top: 9px; }
.skeleton-block.button { width: 122px; height: 44px; margin-top: 28px; border-radius: 8px; }
@keyframes pulse { from { opacity: 0.45; } to { opacity: 1; } }

@media (max-width: 760px) {
  .playlist-hero { flex-direction: column; align-items: stretch; gap: 20px; padding: 20px 18px 22px; margin-bottom: 24px; }
  .hero-cover { width: 160px !important; height: 160px !important; align-self: center; }
  .playlist-meta { padding: 0; }
  .playlist-title { font-size: 25px; }
  .play-all-btn { width: 100%; justify-content: center; margin-top: 16px; }
  .section-head h2 { font-size: 18px; }
  .state-panel { margin: 16px 0; padding: 38px 18px; }
  .hero-skeleton { flex-direction: column; align-items: center; gap: 18px; padding: 20px; }
  .skeleton-cover { width: 160px; height: 160px; }
  .skeleton-copy { width: 100%; padding: 0; }
  .skeleton-block.title { width: 80%; }
}
</style>
