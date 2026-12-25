<template>
  <div class="home">
    <header class="page-head">
      <div class="page-heading">
        <p class="eyebrow">DISCOVER</p>
        <h1>发现音乐</h1>
        <p class="page-desc">从每日推荐和你的歌单开始，把下一首交给音乐。</p>
      </div>
      <RouterLink to="/search" class="search-entry" aria-label="前往搜索歌曲、歌单和专辑">
        <Icon icon="mdi:magnify" />
        <span>搜索歌曲、歌单、专辑</span>
        <span class="search-key" aria-hidden="true">搜索</span>
      </RouterLink>
    </header>

    <aside v-if="isAdmin && store.botsLoaded && !store.bots.length" class="notice-panel" aria-label="机器人设置">
      <Icon icon="mdi:robot-outline" aria-hidden="true" />
      <div>
        <strong>还没有机器人</strong>
        <p>创建第一个机器人，连接你的 TeamSpeak 服务器。</p>
      </div>
      <RouterLink to="/settings?section=bots&create=1" class="btn-primary">创建机器人</RouterLink>
    </aside>
    <aside v-else-if="isAdmin && store.bots.length && store.authStatusLoaded && !store.availableSources.length"
      class="notice-panel" aria-label="音源设置">
      <Icon icon="mdi:music-note-outline" aria-hidden="true" />
      <div>
        <strong>登录音乐平台</strong>
        <p>登录网易云音乐或 QQ 音乐，同步歌单和每日推荐。</p>
      </div>
      <RouterLink to="/settings?section=music" class="btn-primary">登录音源</RouterLink>
    </aside>

    <div v-if="showRetry" class="notice-panel" role="alert">
      <Icon icon="mdi:cloud-alert-outline" />
      <div>
        <strong>暂时无法获取推荐内容</strong>
        <p>请检查当前连接，然后重新加载发现页。</p>
      </div>
      <button type="button" class="btn-secondary" :disabled="loading" @click="loadHome">
        {{ loading ? '正在加载' : '重新加载' }}
      </button>
    </div>

    <div class="focus-grid" :class="{ 'with-now': currentSong }">
      <RouterLink v-if="currentSong" to="/lyrics" class="focus-card now-card">
        <CoverArt :url="currentSong.coverUrl" :size="104" :radius="10" class="now-cover" />
        <span class="focus-copy">
          <span class="focus-kicker">正在播放</span>
          <span class="focus-title">{{ currentSong.name }}</span>
          <span class="focus-desc">{{ currentSong.artist }}<template v-if="currentSong.album"> · {{ currentSong.album }}</template></span>
        </span>
        <span class="focus-action">看歌词 <Icon icon="mdi:arrow-right" /></span>
      </RouterLink>
      <div class="focus-card fm-card">
        <span class="focus-icon"><Icon icon="mdi:radio" /></span>
        <span class="focus-copy">
          <span class="focus-kicker">为你挑选</span>
          <span class="focus-title">私人 FM</span>
          <span class="focus-desc">根据你的口味连续播放，让音乐一直继续。</span>
        </span>
        <button type="button" class="fm-action" :disabled="fmLoading" @click="playFm">
          <Icon :icon="fmLoading ? 'mdi:loading' : 'mdi:play'" />
          {{ fmLoading ? '正在创建…' : '开启私人 FM' }}
        </button>
      </div>
    </div>
    <p v-if="fmError" class="inline-error" role="alert">
      <Icon icon="mdi:alert-circle-outline" /> {{ fmError }}
    </p>

    <section v-if="dailyAvailable.length > 0" class="content-section" aria-labelledby="daily-heading">
      <div class="section-head">
        <div>
          <h2 id="daily-heading">每日推荐</h2>
          <p>为今天准备的声音。</p>
        </div>
        <SourceTabs v-model="dailySource" :sources="dailyAvailable" />
      </div>
      <div v-if="loading" class="song-grid" aria-busy="true" aria-label="正在加载每日推荐">
        <div v-for="n in 12" :key="n" class="skeleton-card">
          <div class="skeleton-cover" /><div class="skeleton-line" /><div class="skeleton-line short" />
        </div>
      </div>
      <div v-else-if="dailyList.length > 0" class="song-grid">
        <button
          v-for="song in dailyList"
          :key="song.id"
          type="button"
          class="song-tile"
          :aria-label="`播放 ${song.name} - ${song.artist}`"
          @click="store.playSong(song)"
        >
          <span class="tile-media">
            <CoverArt :url="song.coverUrl" :size="160" :radius="10" class="tile-cover" />
            <span class="tile-play" aria-hidden="true"><Icon icon="mdi:play" /></span>
          </span>
          <span class="tile-title">{{ song.name }}</span>
          <span class="tile-sub">{{ song.artist }}</span>
        </button>
      </div>
      <div v-else class="empty-panel">
        <Icon icon="mdi:music-note-off-outline" />
        <strong>该来源暂无每日推荐</strong>
        <span>换一个来源，或者稍后再来看看。</span>
      </div>
    </section>

    <section v-if="recommendAvailable.length > 0" class="content-section" aria-labelledby="recommend-heading">
      <div class="section-head">
        <div>
          <h2 id="recommend-heading">推荐歌单</h2>
          <p>沿着一种心情，继续听下去。</p>
        </div>
        <SourceTabs v-model="recommendSource" :sources="recommendAvailable" />
      </div>
      <div v-if="loading" class="playlist-grid" aria-busy="true" aria-label="正在加载推荐歌单">
        <div v-for="n in 6" :key="n" class="skeleton-card">
          <div class="skeleton-cover square" /><div class="skeleton-line" /><div class="skeleton-line short" />
        </div>
      </div>
      <div v-else-if="recommendList.length > 0" class="playlist-grid">
        <RouterLink
          v-for="playlist in recommendList"
          :key="playlist.id"
          :to="`/playlist/${playlist.id}?platform=${playlist.platform}`"
          class="playlist-card"
        >
          <CoverArt :url="playlist.coverUrl" :size="160" :radius="10" class="tile-cover" />
          <span class="tile-title">{{ playlist.name }}</span>
          <span class="tile-sub">推荐歌单</span>
        </RouterLink>
      </div>
      <div v-else class="empty-panel">
        <Icon icon="mdi:playlist-music-outline" />
        <strong>该来源暂无推荐歌单</strong>
        <span>切换来源查看其他推荐。</span>
      </div>
    </section>

    <section v-if="userAvailable.length > 0" class="content-section" aria-labelledby="mine-heading">
      <div class="section-head">
        <div>
          <h2 id="mine-heading">我的歌单 <span v-if="!loading && currentUserPlaylists.length > 0" class="count">{{ currentUserPlaylists.length }}</span></h2>
          <p>登录后同步到当前音乐账号。</p>
        </div>
        <SourceTabs v-model="userSource" :sources="userAvailable" />
      </div>
      <div v-if="loading" class="playlist-grid" aria-busy="true" aria-label="正在加载我的歌单">
        <div v-for="n in 6" :key="n" class="skeleton-card">
          <div class="skeleton-cover square" /><div class="skeleton-line" /><div class="skeleton-line short" />
        </div>
      </div>
      <div v-else-if="currentUserPlaylists.length > 0" class="playlist-grid">
        <RouterLink
          v-for="pl in visibleUserPlaylists"
          :key="pl.id"
          :to="`/playlist/${pl.id}?platform=${pl.platform}`"
          class="playlist-card"
        >
          <CoverArt :url="pl.coverUrl" :size="160" :radius="10" class="tile-cover" />
          <span class="tile-title">{{ pl.name }}</span>
          <span class="tile-sub">{{ pl.songCount }} 首</span>
        </RouterLink>
      </div>
      <div v-else class="empty-panel">
        <Icon icon="mdi:playlist-music-outline" />
        <strong>这个来源还没有你的歌单</strong>
        <span v-if="isAdmin">可以在设置中确认音乐账号是否已登录。</span>
      </div>
      <button
        v-if="currentUserPlaylists.length > USER_PLAYLIST_LIMIT"
        type="button"
        class="expand-btn"
        @click="userPlaylistsExpanded = !userPlaylistsExpanded"
      >
        {{ userPlaylistsExpanded ? '收起' : `展开全部 ${currentUserPlaylists.length} 个歌单` }}
        <Icon :icon="userPlaylistsExpanded ? 'mdi:chevron-up' : 'mdi:chevron-down'" />
      </button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { Icon } from '@iconify/vue';
import axios from 'axios';
import { usePlayerStore, type Song, type Source } from '../stores/player.js';
import { loadTabSource, saveTabSource } from '../stores/sourceTabs.js';
import CoverArt from '../components/CoverArt.vue';
import SourceTabs from '../components/SourceTabs.vue';
import { useSession } from '../composables/useSession.js';

const { isAdmin } = useSession();
const store = usePlayerStore();
const currentSong = computed(() => store.currentSong);
const USER_PLAYLIST_LIMIT = 20;
const userPlaylistsExpanded = ref(false);
const loading = ref(true);
const fmLoading = ref(false);
const fmError = ref('');

const recommendAvailable = computed<Source[]>(() => {
  const s: Source[] = ['netease'];
  if (store.authStatus.qq) s.push('qq');
  return s;
});
const dailyAvailable = computed<Source[]>(() => store.availableSources);
const userAvailable = computed<Source[]>(() => store.availableSources);

const recommendSource = ref<Source>(loadTabSource('home.recommend'));
const dailySource = ref<Source>(loadTabSource('home.daily'));
const userSource = ref<Source>(loadTabSource('home.user'));

watch(recommendSource, (v) => saveTabSource('home.recommend', v));
watch(dailySource, (v) => saveTabSource('home.daily', v));
watch(userSource, (v) => saveTabSource('home.user', v));

const recommendSourceSafe = computed<Source>(() =>
  recommendAvailable.value.includes(recommendSource.value)
    ? recommendSource.value
    : recommendAvailable.value[0] ?? 'netease'
);
const dailySourceSafe = computed<Source>(() =>
  dailyAvailable.value.includes(dailySource.value)
    ? dailySource.value
    : dailyAvailable.value[0] ?? 'netease'
);
const userSourceSafe = computed<Source>(() =>
  userAvailable.value.includes(userSource.value)
    ? userSource.value
    : userAvailable.value[0] ?? 'netease'
);

const dailyList = computed(() => (store.dailySongs[dailySourceSafe.value] ?? []).slice(0, 12));
const recommendList = computed(() => store.recommendPlaylists[recommendSourceSafe.value] ?? []);
const currentUserPlaylists = computed(() => store.userPlaylists[userSourceSafe.value] ?? []);
const visibleUserPlaylists = computed(() =>
  userPlaylistsExpanded.value
    ? currentUserPlaylists.value
    : currentUserPlaylists.value.slice(0, USER_PLAYLIST_LIMIT)
);
const showRetry = computed(() => !loading.value && store.lastFetchTime === 0);

async function loadHome() {
  loading.value = true;
  try {
    await store.fetchHomeData();
  } catch {
    // lastFetchTime remains unchanged; the retry notice uses that state.
  } finally {
    loading.value = false;
  }
}

async function playFm() {
  if (fmLoading.value) return;
  fmError.value = '';
  fmLoading.value = true;
  try {
    const res = await axios.get('/api/music/personal/fm');
    const songs: Song[] = res.data.songs ?? [];
    if (songs.length === 0) {
      fmError.value = '私人 FM 暂未返回可播放的歌曲，请稍后重试。';
      return;
    }
    await store.play(songs[0].name, songs[0].platform);
    for (let i = 1; i < songs.length; i++) {
      await store.addToQueue(songs[i].name, songs[i].platform);
    }
  } catch {
    fmError.value = '私人 FM 暂时无法播放，请检查连接后重试。';
  } finally {
    fmLoading.value = false;
  }
}

onMounted(loadHome);
</script>

<style lang="scss" scoped>
.home { max-width: 1280px; margin: 0 auto; }

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 28px;
  margin-bottom: 30px;
}

.eyebrow {
  margin-bottom: 8px;
  color: var(--accent-soft);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.page-heading h1 {
  font-size: var(--fs-hero);
  letter-spacing: -0.025em;
}

.page-desc {
  margin-top: 8px;
  color: var(--text-body);
  font-size: 14px;
}

.search-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(420px, 100%);
  min-height: 48px;
  padding: 0 12px 0 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-body);
  font-size: 14px;
  transition: border-color var(--transition-fast);
}

.search-entry:hover { border-color: var(--text-muted); }
.search-entry > :first-child { font-size: 20px; color: var(--text-strong); }
.search-key {
  margin-left: auto;
  padding: 3px 7px;
  border: 1px solid var(--border-subtle);
  border-radius: 5px;
  color: var(--text-body);
  font-size: 11px;
}

.notice-panel {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 24px;
  padding: 18px 20px;
  border: 1px solid var(--text-muted);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}

.notice-panel > :first-child { flex-shrink: 0; color: var(--text-strong); font-size: 26px; }
.notice-panel > div { flex: 1; min-width: 0; }
.notice-panel strong { color: var(--text-strong); font-weight: 600; }
.notice-panel p { margin-top: 3px; color: var(--text-body); font-size: 13px; }

.focus-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  margin-bottom: 40px;
}

.focus-grid.with-now { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }

.focus-card {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 142px;
  padding: 24px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  text-align: left;
  transition: border-color var(--transition-fast), background var(--transition-fast);
}

.focus-card:hover {
  border-color: var(--accent-border);
  background: var(--bg-elevated);
}

.now-card { gap: 20px; }
.now-card {
  border-color: var(--accent-border);
  background:
    radial-gradient(260px circle at 96% 0%, rgba(209, 242, 106, 0.09), transparent 70%),
    linear-gradient(125deg, rgba(107, 78, 244, 0.22) 0%, rgba(21, 26, 45, 0.96) 58%, var(--bg-surface) 100%);
}
.now-card:hover {
  border-color: var(--accent-soft);
  background:
    radial-gradient(260px circle at 96% 0%, rgba(209, 242, 106, 0.12), transparent 70%),
    linear-gradient(125deg, rgba(107, 78, 244, 0.27) 0%, rgba(21, 26, 45, 0.96) 58%, var(--bg-surface) 100%);
}
.now-cover { display: block; width: 104px !important; height: 104px !important; }
.now-card:hover .focus-title { color: var(--text-strong); }
.now-card .focus-title {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.now-card .focus-desc { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.now-card .focus-copy { min-width: 0; }
.now-card .focus-action { padding-left: 8px; }

.fm-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-areas:
    'icon copy'
    'action action';
  align-items: center;
  gap: 14px 16px;
}

.fm-card:hover { background: var(--bg-surface); border-color: var(--accent-border); }
.focus-grid:not(.with-now) .fm-card {
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'icon copy action';
}
.fm-card .focus-icon {
  grid-area: icon;
  border-color: var(--accent-border);
  background: var(--accent-tint);
  color: var(--accent-soft);
}
.fm-card .focus-copy { grid-area: copy; }
.fm-card .focus-title { grid-area: initial; }
.fm-card .focus-kicker { color: var(--accent-soft); }
.fm-card .focus-desc { color: var(--text-body); }
.fm-card .focus-action { grid-area: action; }

.fm-action {
  display: inline-flex;
  grid-area: action;
  align-items: center;
  justify-content: center;
  gap: 6px;
  justify-self: start;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--accent);
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  transition: border-color var(--transition-fast), background var(--transition-fast);
}
.fm-action:hover:not(:disabled) { border-color: var(--accent-hover); background: var(--accent-hover); }
.fm-action:disabled { border-color: var(--border-subtle); background: var(--bg-elevated); color: var(--text-muted); cursor: progress; }
.fm-action :deep(svg) { font-size: 17px; }
.fm-action :deep(.mdi-loading) { animation: spin 0.9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.focus-grid:not(.with-now) .fm-card { padding: 28px 32px; }
.focus-grid:not(.with-now) .fm-action { justify-self: end; }

.focus-grid:not(.with-now) .focus-icon { width: 64px; height: 64px; font-size: 34px; }
.focus-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  font-size: 28px;
}

.focus-copy { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.focus-kicker { color: var(--accent-soft); font-size: 11px; font-weight: 600; letter-spacing: 0.08em; }
.focus-title { margin-top: 4px; color: var(--text-strong); font-size: 21px; font-weight: 600; }
.focus-desc { margin-top: 5px; color: var(--text-body); font-size: 13px; }

.focus-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  color: var(--text-strong);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.inline-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: -24px 0 28px;
  padding: 12px 14px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-strong);
  font-size: 13px;
}

.content-section { margin-bottom: 40px; }
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.section-head h2 { font-size: 21px; }
.section-head p { margin-top: 4px; color: var(--text-body); font-size: 12px; }
.count {
  display: inline-flex;
  margin-left: 5px;
  vertical-align: middle;
  color: var(--text-body);
  font-size: 12px;
  font-weight: 500;
}

.song-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 24px 18px;
}

.playlist-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 24px 18px;
}

.song-tile,
.playlist-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  min-width: 0;
  text-align: left;
  border-radius: var(--radius-sm);
}

.tile-cover {
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1 / 1;
  transition: border-color var(--transition-fast);
}

.tile-media { position: relative; display: block; }
.tile-play {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--live);
  color: var(--live-ink);
  font-size: 22px;
  box-shadow: 0 6px 20px rgba(209, 242, 106, 0.22);
  opacity: 0;
  transform: scale(0.94);
  transition: opacity var(--transition-fast), transform var(--transition-fast);
  pointer-events: none;
}
.song-tile:hover .tile-play,
.song-tile:focus-visible .tile-play { opacity: 1; transform: none; }
@media (hover: none) { .tile-play { opacity: 1; transform: none; } }

.song-tile:hover .tile-cover,
.playlist-card:hover .tile-cover { border-color: var(--text-muted); }
.tile-title {
  margin-top: 10px;
  overflow: hidden;
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.tile-sub {
  margin-top: 4px;
  overflow: hidden;
  color: var(--text-body);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.skeleton-card { min-width: 0; }
.skeleton-cover { width: 100%; aspect-ratio: 1 / 1; border-radius: 10px; background: var(--bg-surface); border: 1px solid var(--border-subtle); }
.skeleton-line { height: 12px; width: 78%; margin-top: 12px; border-radius: 4px; background: var(--bg-surface); animation: pulse 1.4s ease-in-out infinite alternate; }
.skeleton-line.short { width: 46%; margin-top: 8px; }
.skeleton-card .skeleton-cover { animation: pulse 1.4s ease-in-out infinite alternate; }
@keyframes pulse { from { opacity: 0.45; } to { opacity: 1; } }

.empty-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 30px 18px;
  border: 1px dashed var(--border-subtle);
  border-radius: var(--radius-md);
  text-align: center;
  color: var(--text-body);
  font-size: 13px;
}
.empty-panel > :first-child { margin-bottom: 4px; font-size: 28px; color: var(--text-body); }
.empty-panel strong { color: var(--text-strong); font-size: 14px; font-weight: 600; }

.expand-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 44px;
  margin: 14px auto 0;
  padding: 0 12px;
  color: var(--text-body);
  font-size: 13px;
}
.expand-btn:hover { color: var(--text-strong); }

@media (max-width: 1180px) {
  .song-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .playlist-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 760px) {
  .page-head { flex-direction: column; align-items: stretch; gap: 18px; margin-bottom: 22px; }
  .page-heading h1 { font-size: 29px; }
  .focus-grid { grid-template-columns: 1fr; gap: 12px; margin-bottom: 30px; }
  .focus-grid.with-now { grid-template-columns: 1fr; }
  .focus-grid:not(.with-now) .fm-card {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: 'icon copy' 'action action';
    padding: 18px 16px;
  }
  .focus-grid:not(.with-now) .fm-action { justify-self: start; }
  .focus-grid:not(.with-now) .focus-icon { width: 44px; height: 44px; font-size: 24px; }
  .focus-card { min-height: 112px; padding: 18px 16px; gap: 12px; }
  .now-card { gap: 14px; }
  .now-cover { width: 90px !important; height: 90px !important; }
  .now-card .focus-action { font-size: 0; gap: 0; padding-left: 0; }
  .now-card .focus-action :deep(svg) { font-size: 22px; }
  .focus-icon { width: 44px; height: 44px; font-size: 24px; }
  .focus-title { font-size: 18px; }
  .focus-desc { font-size: 12px; }
  .content-section { margin-bottom: 32px; }
  .section-head { align-items: flex-start; gap: 12px; }
  .section-head h2 { font-size: 19px; }
  .section-head p { display: none; }
  .song-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 13px; }
  .playlist-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 13px; }
  .notice-panel { align-items: flex-start; flex-wrap: wrap; }
  .notice-panel > div { flex-basis: calc(100% - 46px); }
  .notice-panel > button, .notice-panel > a { margin-left: 40px; }
  .inline-error { margin-top: -12px; }
}
</style>
