<template>
  <div class="search-page">
    <header class="page-head">
      <h1>搜索</h1>
      <p>在网易云音乐和 QQ 音乐中寻找下一首。</p>
    </header>

    <form class="search-form" role="search" @submit.prevent="doSearch">
      <div class="search-input-wrap">
        <Icon icon="mdi:magnify" class="search-icon" aria-hidden="true" />
        <label class="sr-only" for="catalog-search">搜索歌曲、歌手、专辑或歌单</label>
        <input
          id="catalog-search"
          ref="searchInput"
          v-model="query"
          class="search-input"
          type="search"
          name="q"
          autocomplete="off"
          placeholder="搜索歌曲、歌手、专辑或歌单…"
        />
      </div>
      <button type="submit" class="btn-primary search-submit" :disabled="loading || !query.trim()">
        {{ loading ? '搜索中' : '搜索' }}
      </button>
    </form>

    <div v-if="loading" class="song-panel" aria-busy="true" aria-label="正在搜索">
      <div v-for="n in 6" :key="n" class="skeleton-row">
        <div class="skeleton-block cover" /><div class="skeleton-lines"><div class="skeleton-block line" /><div class="skeleton-block line short" /></div>
      </div>
    </div>

    <div v-else-if="error" class="state-panel" role="alert">
      <Icon icon="mdi:cloud-alert-outline" />
      <h2>搜索暂时没有完成</h2>
      <p>无法连接到搜索服务。请检查网络后重试，已保留你的关键词。</p>
      <button type="button" class="btn-secondary" @click="doSearch">重试</button>
    </div>

    <template v-else-if="hasAnyResults">
      <div class="result-controls">
        <SourceTabs v-model="selectedSource" :sources="sources" />
        <div class="type-tabs" role="tablist" aria-label="内容类型">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            class="type-tab"
            :class="{ active: activeTab === tab.id }"
            :aria-selected="activeTab === tab.id"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}<span class="tab-count">{{ tab.count }}</span>
          </button>
        </div>
      </div>

      <p class="result-summary" role="status">
        “{{ lastQuery }}”的搜索结果 · 当前来源：{{ sourceLabel(selectedSource) }}
      </p>

      <section v-if="activeTab === 'songs' && filteredSongs.length > 0" class="song-panel">
        <SongCard
          v-for="(song, i) in filteredSongs"
          :key="`${song.platform}-${song.id}-${i}`"
          :song="song"
          :index="i + 1"
          :active="store.currentSong?.id === song.id"
          @play="store.playSong(song)"
          @playNext="store.playNextSong(song)"
          @add="store.addSong(song)"
        />
      </section>

      <section v-else-if="activeTab === 'albums' && filteredAlbums.length > 0" class="card-grid">
        <RouterLink
          v-for="al in filteredAlbums"
          :key="`${al.platform}-${al.id}`"
          :to="`/album/${al.id}?platform=${al.platform}`"
          class="result-card"
        >
          <CoverArt :url="al.coverUrl" :size="160" :radius="10" class="result-cover" />
          <span class="card-name">{{ al.name }}</span>
          <span class="card-sub">{{ al.artist }}</span>
          <span class="platform-badge">{{ badgeLabel(al.platform) }}</span>
        </RouterLink>
      </section>

      <section v-else-if="activeTab === 'playlists' && filteredPlaylists.length > 0" class="card-grid">
        <RouterLink
          v-for="pl in filteredPlaylists"
          :key="`${pl.platform}-${pl.id}`"
          :to="`/playlist/${pl.id}?platform=${pl.platform}`"
          class="result-card"
        >
          <CoverArt :url="pl.coverUrl" :size="160" :radius="10" class="result-cover" />
          <span class="card-name">{{ pl.name }}</span>
          <span v-if="pl.songCount !== undefined" class="card-sub">{{ pl.songCount }} 首</span>
          <span class="platform-badge">{{ badgeLabel(pl.platform) }}</span>
        </RouterLink>
      </section>

      <div v-else class="state-panel compact" role="status">
        <Icon icon="mdi:music-note-off-outline" />
        <h2>这个来源没有{{ typeLabel(activeTab) }}结果</h2>
        <p>可以切换到另一个来源，或换一个更简短的关键词。</p>
      </div>
    </template>

    <div v-else-if="searched" class="state-panel" role="status">
      <Icon icon="mdi:magnify-close" />
      <h2>没有找到与“{{ lastQuery }}”相关的内容</h2>
      <p>检查关键词是否完整，或尝试歌手的其他作品、歌曲名的一部分。</p>
      <button type="button" class="btn-secondary" @click="focusInput">修改关键词</button>
    </div>

    <div v-else class="state-panel guide-panel">
      <Icon icon="mdi:music-search-outline" />
      <h2>搜索整个音乐目录</h2>
      <p>输入歌名、歌手、专辑或歌单名称。可以先试试这些关键词：</p>
      <div class="suggestion-list" aria-label="搜索建议">
        <button v-for="word in suggestions" :key="word" type="button" class="suggestion" @click="useSuggestion(word)">
          {{ word }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import axios from 'axios';
import { usePlayerStore, type Song, type Source } from '../stores/player.js';
import SongCard from '../components/SongCard.vue';
import CoverArt from '../components/CoverArt.vue';
import SourceTabs from '../components/SourceTabs.vue';

type ResultTab = 'songs' | 'albums' | 'playlists';
const store = usePlayerStore();
const route = useRoute();
const router = useRouter();

const SOURCE_STORAGE_KEY = 'search-source';
const sources: Source[] = ['netease', 'qq'];
const suggestions = ['华语流行', '轻音乐', '周杰伦', '钢琴'];

function loadSource(): Source {
  try {
    const stored = localStorage.getItem(SOURCE_STORAGE_KEY);
    if (stored === 'netease' || stored === 'qq') return stored;
  } catch { /* localStorage blocked */ }
  return 'netease';
}

const query = ref((route.query.q as string) || '');
const lastQuery = ref(query.value.trim());
const activeTab = ref<ResultTab>('songs');
const selectedSource = ref<Source>(loadSource());
const searchInput = ref<HTMLInputElement | null>(null);

interface Album { id: string; name: string; artist: string; coverUrl: string; songCount?: number; platform: string; }
interface Playlist { id: string; name: string; coverUrl: string; songCount?: number; platform: string; }

const allSongs = ref<Song[]>([]);
const allAlbums = ref<Album[]>([]);
const allPlaylists = ref<Playlist[]>([]);
const loading = ref(false);
const searched = ref(false);
const error = ref(false);

const filteredSongs = computed(() => allSongs.value.filter((s) => s.platform === selectedSource.value));
const filteredAlbums = computed(() => allAlbums.value.filter((a) => a.platform === selectedSource.value));
const filteredPlaylists = computed(() => allPlaylists.value.filter((p) => p.platform === selectedSource.value));
const hasAnyResults = computed(() => allSongs.value.length + allAlbums.value.length + allPlaylists.value.length > 0);
const tabs = computed(() => [
  { id: 'songs' as const, label: '单曲', count: filteredSongs.value.length },
  { id: 'albums' as const, label: '专辑', count: filteredAlbums.value.length },
  { id: 'playlists' as const, label: '歌单', count: filteredPlaylists.value.length },
]);

watch(selectedSource, (src) => {
  try { localStorage.setItem(SOURCE_STORAGE_KEY, src); } catch { /* ignore */ }
});

function sourceLabel(platform: string): string {
  return platform === 'qq' ? 'QQ 音乐' : '网易云音乐';
}
function badgeLabel(platform: string): string {
  return platform === 'qq' ? 'QQ' : '网易云';
}
function typeLabel(tab: ResultTab): string {
  return tab === 'albums' ? '专辑' : tab === 'playlists' ? '歌单' : '单曲';
}

async function focusInput() {
  await nextTick();
  searchInput.value?.focus();
  searchInput.value?.select();
}

function useSuggestion(word: string) {
  query.value = word;
  void doSearch();
}

async function doSearch() {
  const q = query.value.trim();
  if (!q || loading.value) return;
  query.value = q;
  lastQuery.value = q;
  loading.value = true;
  error.value = false;
  searched.value = true;
  activeTab.value = 'songs';
  void router.replace({ query: { ...route.query, q } });
  try {
    const res = await axios.get('/api/music/search/all', { params: { q } });
    const normalize = <T extends { platform?: string }>(items: unknown): T[] =>
      Array.isArray(items)
        ? (items as T[]).filter((item) => item.platform === 'netease' || item.platform === 'qq')
        : [];
    allSongs.value = normalize<Song>(res.data.songs);
    allAlbums.value = normalize<Album>(res.data.albums);
    allPlaylists.value = normalize<Playlist>(res.data.playlists);
  } catch {
    error.value = true;
    allSongs.value = [];
    allAlbums.value = [];
    allPlaylists.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (query.value) {
    void doSearch();
  } else {
    searchInput.value?.focus();
  }
});
</script>

<style lang="scss" scoped>
.search-page { max-width: 1280px; margin: 0 auto; }
.page-head { margin-bottom: 20px; }
.page-head h1 { font-size: var(--fs-hero); letter-spacing: -0.025em; }
.page-head p { margin-top: 7px; color: var(--text-body); font-size: 14px; }

.search-form {
  display: flex;
  align-items: stretch;
  gap: 10px;
  max-width: 840px;
  margin-bottom: 30px;
}

.search-input-wrap {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: 48px;
  padding: 0 16px;
  border: 1px solid var(--text-muted);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  transition: border-color var(--transition-fast);
}
.search-input-wrap:focus-within { border-color: var(--accent-soft); }
.search-icon { margin-right: 10px; flex-shrink: 0; color: var(--text-body); font-size: 22px; }
.search-input {
  width: 100%;
  height: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-strong);
  font: inherit;
  font-size: 15px;
}
.search-input::placeholder { color: var(--text-muted); }
.search-input::-webkit-search-cancel-button { filter: grayscale(1); }
.search-submit { flex-shrink: 0; min-height: 48px; padding: 0 28px; }

.result-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px 24px;
  margin-bottom: 16px;
}

.type-tabs {
  display: flex;
  align-items: stretch;
  gap: 22px;
  overflow-x: auto;
  scrollbar-width: none;
}
.type-tabs::-webkit-scrollbar { display: none; }
.type-tab {
  position: relative;
  min-height: 44px;
  padding: 0 2px;
  color: var(--text-body);
  font-size: 14px;
  white-space: nowrap;
}
.type-tab:hover { color: var(--text-strong); }
.type-tab.active { color: var(--text-strong); font-weight: 600; }
.type-tab.active::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 2px;
  background: var(--accent-soft);
}
.tab-count { margin-left: 6px; color: var(--text-body); font-size: 12px; font-weight: 400; }
.result-summary { margin-bottom: 14px; color: var(--text-body); font-size: 13px; }

.song-panel {
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 24px 18px;
}
.result-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-bottom: 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  color: inherit;
  transition: border-color var(--transition-fast);
}
.result-card:hover { border-color: var(--text-muted); }
.result-cover {
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1 / 1;
  margin-bottom: 10px;
}
.card-name {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.card-sub { margin-top: 4px; color: var(--text-body); font-size: 12px; }
.platform-badge {
  align-self: flex-start;
  margin-top: 7px;
  padding: 2px 7px;
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  color: var(--text-body);
  font-size: 11px;
  line-height: 1.4;
}

.state-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 840px;
  margin: 28px 0;
  padding: 50px 24px;
  border: 1px dashed var(--border-subtle);
  border-radius: var(--radius-lg);
  text-align: center;
}
.state-panel > :first-child { margin-bottom: 14px; color: var(--text-muted); font-size: 48px; }
.state-panel h2 { color: var(--text-strong); font-size: 19px; }
.state-panel p { max-width: 560px; margin-top: 8px; color: var(--text-body); font-size: 13px; line-height: 1.8; }
.state-panel > button { margin-top: 20px; min-height: 44px; }
.state-panel.compact { margin-top: 0; padding: 36px 20px; }
.state-panel.compact > :first-child { font-size: 34px; }

.guide-panel { border-style: solid; background: var(--bg-surface); }
.suggestion-list { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 18px; }
.suggestion {
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  color: var(--text-body);
  font-size: 13px;
  transition: border-color var(--transition-fast), color var(--transition-fast);
}
.suggestion:hover { border-color: var(--accent-soft); color: var(--text-strong); }

.skeleton-row {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 64px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border-subtle);
}
.skeleton-row:last-child { border-bottom: 0; }
.skeleton-block { background: var(--bg-elevated); animation: pulse 1.4s ease-in-out infinite alternate; }
.skeleton-block.cover { width: 40px; height: 40px; border-radius: 8px; flex-shrink: 0; }
.skeleton-lines { flex: 1; }
.skeleton-block.line { width: 46%; max-width: 360px; height: 12px; border-radius: 4px; }
.skeleton-block.short { width: 24%; margin-top: 8px; }
@keyframes pulse { from { opacity: 0.45; } to { opacity: 1; } }

@media (max-width: 760px) {
  .page-head h1 { font-size: 29px; }
  .search-form { gap: 8px; margin-bottom: 22px; }
  .search-submit { padding: 0 18px; }
  .result-controls { gap: 12px; }
  .type-tabs { gap: 20px; max-width: 100%; }
  .card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 13px; }
  .state-panel { margin: 18px 0; padding: 36px 18px; }
  .state-panel h2 { font-size: 18px; }
}
@media (max-width: 380px) {
  .search-form { flex-wrap: wrap; }
  .search-input-wrap { flex-basis: 100%; }
  .search-submit { width: 100%; }
}
</style>
