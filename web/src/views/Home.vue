<template>
  <div class="home">
    <header class="page-head">
      <h1>发现音乐</h1>
      <RouterLink to="/search" class="search-entry" aria-label="前往搜索歌曲、歌单和专辑">
        <Icon :icon="mdiMagnify" />
        <span>搜索歌曲、歌单、专辑</span>
      </RouterLink>
    </header>

    <aside v-if="isAdmin && store.botsLoaded && !store.bots.length" class="notice-panel" aria-label="机器人设置">
      <Icon :icon="mdiRobotOutline" aria-hidden="true" />
      <div>
        <strong>连接 TeamSpeak</strong>
        <p>创建机器人后，就能在频道里点歌。</p>
      </div>
      <RouterLink to="/settings?section=bots&create=1" class="btn-primary">创建机器人</RouterLink>
    </aside>
    <aside v-else-if="isAdmin && store.bots.length && store.authStatusLoaded && !store.availableSources.length"
      class="notice-panel" aria-label="音源设置">
      <Icon :icon="mdiMusicNoteOutline" aria-hidden="true" />
      <div>
        <strong>同步音乐账号</strong>
        <p>登录网易云音乐或 QQ 音乐，查看歌单和每日推荐。</p>
      </div>
      <RouterLink to="/settings?section=music" class="btn-primary">登录音乐平台</RouterLink>
    </aside>

    <div v-if="showRetry" class="notice-panel" role="alert">
      <Icon :icon="mdiCloudAlertOutline" />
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
        <CoverArt :url="currentSong.coverUrl" :size="88" :radius="8" class="now-cover" />
        <span class="focus-copy">
          <span class="focus-kicker" :class="{ playing: store.isPlaying && !store.isPaused }">
            <SignalMark :active="store.isPlaying && !store.isPaused" />
            {{ store.isPaused ? '已暂停' : store.isPlaying ? '正在播放' : '当前歌曲' }}
          </span>
          <span class="focus-title">{{ currentSong.name }}</span>
          <span class="focus-desc">{{ currentSong.artist }}<template v-if="currentSong.album"> · {{ currentSong.album }}</template></span>
        </span>
        <span class="focus-action">看歌词 <Icon :icon="mdiArrowRight" /></span>
      </RouterLink>
      <div class="focus-card fm-card">
        <span class="focus-copy">
          <span class="focus-title"><Icon :icon="mdiRadio" /> 私人 FM</span>
          <span class="focus-desc">根据听歌偏好选曲</span>
        </span>
        <button type="button" class="fm-action" aria-label="开启私人 FM" :disabled="fmLoading" @click="playFm">
          <Icon :icon="fmLoading ? mdiLoading : mdiPlay" :class="{ spinning: fmLoading }" />
          {{ fmLoading ? '加载中' : '播放' }}
        </button>
      </div>
    </div>
    <p v-if="fmError" class="inline-error" role="alert">
      <Icon :icon="mdiAlertCircleOutline" /> {{ fmError }}
    </p>

    <section v-if="dailyAvailable.length > 0" class="content-section" aria-labelledby="daily-heading">
      <div class="section-head">
        <div>
          <h2 id="daily-heading">每日推荐</h2>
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
            <span class="tile-play" aria-hidden="true"><Icon :icon="mdiPlay" /></span>
          </span>
          <span class="tile-title">{{ song.name }}</span>
          <span class="tile-sub">{{ song.artist }}</span>
        </button>
      </div>
      <div v-else class="empty-panel">
        <Icon :icon="mdiMusicNoteOffOutline" />
        <strong>暂无每日推荐</strong>
        <span v-if="dailyAvailable.length > 1">试试另一个音乐平台。</span>
      </div>
    </section>

    <section v-if="recommendAvailable.length > 0" class="content-section" aria-labelledby="recommend-heading">
      <div class="section-head">
        <div>
          <h2 id="recommend-heading">推荐歌单</h2>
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
        </RouterLink>
      </div>
      <div v-else class="empty-panel">
        <Icon :icon="mdiPlaylistMusicOutline" />
        <strong>暂无推荐歌单</strong>
        <span v-if="recommendAvailable.length > 1">试试另一个音乐平台。</span>
      </div>
    </section>

    <section v-if="userAvailable.length > 0" class="content-section" aria-labelledby="mine-heading">
      <div class="section-head">
        <div>
          <h2 id="mine-heading">我的歌单 <span v-if="!loading && currentUserPlaylists.length > 0" class="count">{{ currentUserPlaylists.length }}</span></h2>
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
        <Icon :icon="mdiPlaylistMusicOutline" />
        <strong>这个平台还没有歌单</strong>
        <span v-if="isAdmin">可以在设置中确认音乐账号是否已登录。</span>
      </div>
      <button
        v-if="currentUserPlaylists.length > USER_PLAYLIST_LIMIT"
        type="button"
        class="expand-btn"
        @click="userPlaylistsExpanded = !userPlaylistsExpanded"
      >
        {{ userPlaylistsExpanded ? '收起' : `展开全部 ${currentUserPlaylists.length} 个歌单` }}
        <Icon :icon="userPlaylistsExpanded ? mdiChevronUp : mdiChevronDown" />
      </button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import SignalMark from '../components/SignalMark.vue';
import Icon from '../components/Icon.vue';
import {
  mdiAlertCircleOutline,
  mdiArrowRight,
  mdiChevronDown,
  mdiChevronUp,
  mdiCloudAlertOutline,
  mdiLoading,
  mdiMagnify,
  mdiMusicNoteOffOutline,
  mdiMusicNoteOutline,
  mdiPlay,
  mdiPlaylistMusicOutline,
  mdiRadio,
  mdiRobotOutline,
} from '@mdi/js';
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
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}
.page-head h1 { font-size: var(--fs-hero); }

.search-entry {
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(360px, 100%);
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-muted);
  font-size: 14px;
  transition: border-color var(--transition-fast), color var(--transition-fast);
}
.search-entry:hover { border-color: var(--border-input); color: var(--text-strong); }
.search-entry svg { font-size: 18px; }

.notice-panel {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
  padding: 16px 20px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}

.notice-panel > :first-child { flex-shrink: 0; color: var(--text-strong); font-size: 20px; }
.notice-panel > div { flex: 1; min-width: 0; }
.notice-panel strong { color: var(--text-strong); font-weight: 600; }
.notice-panel p { margin-top: 4px; color: var(--text-body); font-size: 13px; }

.focus-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  margin-bottom: 32px;
}
.focus-grid.with-now { grid-template-columns: minmax(0, 3fr) minmax(304px, 2fr); }
.focus-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}
.now-card { transition: background-color var(--transition-fast); }
.now-card:hover { background: var(--bg-elevated); }
.focus-copy { display: grid; gap: 4px; min-width: 0; flex: 1; }
.focus-kicker, .focus-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  font-size: 13px;
  color: var(--text-body);
}
.focus-kicker.playing { color: var(--live); }
.focus-kicker .signal { width: 16px; height: 16px; }
.focus-title, .focus-desc { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.focus-title { font-size: 20px; font-weight: 600; color: var(--text-strong); }
.focus-desc { color: var(--text-body); font-size: 13px; }
.fm-card .focus-title { display: flex; align-items: center; gap: 8px; font-size: 18px; }
.fm-card .focus-title svg { color: var(--text-body); }
.fm-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--border-input);
  border-radius: var(--radius-sm);
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 500;
  transition: background-color var(--transition-fast);
}
.fm-action:hover:not(:disabled) { background: var(--hover-bg); }
.fm-action svg { font-size: 18px; }
.spinning { animation: spin 900ms linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.inline-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: -16px 0 24px;
  padding: 12px 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-strong);
  font-size: 13px;
}

.content-section { margin-bottom: 32px; }
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.section-head h2 { font-size: 20px; }
.count {
  display: inline-flex;
  margin-left: 4px;
  vertical-align: middle;
  color: var(--text-body);
  font-size: 12px;
  font-weight: 500;
}

.song-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 24px 16px;
}

.playlist-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 24px 16px;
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
  right: 8px;
  bottom: 8px;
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
  opacity: 0;
  transition: opacity var(--transition-fast);
  pointer-events: none;
}
.song-tile:hover .tile-play,
.song-tile:focus-visible .tile-play { opacity: 1; }
@media (hover: none) {
  .tile-play { opacity: 1; background: rgb(0 0 0 / 64%); color: var(--text-strong); width: 32px; height: 32px; }
}

.song-tile:hover .tile-cover,
.playlist-card:hover .tile-cover { border-color: var(--text-muted); }
.tile-title {
  margin-top: 8px;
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
.skeleton-line { height: 12px; width: 78%; margin-top: 12px; border-radius: 4px; background: var(--bg-surface); }
.skeleton-line.short { width: 46%; margin-top: 8px; }

.empty-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 16px;
  border: 1px solid var(--border-subtle);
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
  .page-head { flex-direction: column; align-items: stretch; gap: 16px; margin-bottom: 20px; }
  .page-head h1 { font-size: 24px; }
  .search-entry { width: 100%; }
  .focus-grid, .focus-grid.with-now { grid-template-columns: minmax(0, 1fr); gap: 12px; margin-bottom: 24px; }
  .focus-card { padding: 16px; gap: 12px; }
  .now-cover { width: 72px !important; height: 72px !important; }
  .now-card .focus-action { font-size: 0; gap: 0; }
  .now-card .focus-action svg { font-size: 18px; }
  .focus-title { font-size: 18px; }
  .focus-desc { font-size: 12px; }
  .section-head { gap: 8px; flex-wrap: wrap; }
  .section-head h2 { font-size: 18px; }
  .song-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; }
  .playlist-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; }
  .notice-panel { align-items: flex-start; flex-wrap: wrap; }
  .notice-panel > div { flex-basis: calc(100% - 36px); }
  .notice-panel > button, .notice-panel > a { margin-left: 36px; }
  .inline-error { margin-top: -12px; }
}
</style>
