import { createRouter, createWebHistory } from 'vue-router';
import { useSession } from '../composables/useSession.js';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('../views/Home.vue') },
    { path: '/search', name: 'search', component: () => import('../views/Search.vue') },
    { path: '/library', name: 'library', component: () => import('../views/Library.vue') },
    {
      path: '/playlist/:id',
      name: 'playlist',
      component: () => import('../views/Playlist.vue'),
      meta: { kind: 'playlist' },
    },
    {
      path: '/album/:id',
      name: 'album',
      component: () => import('../views/Playlist.vue'),
      meta: { kind: 'album' },
    },
    { path: '/lyrics', name: 'lyrics', component: () => import('../views/Lyrics.vue') },
    { path: '/history', name: 'history', component: () => import('../views/History.vue') },
    { path: '/settings', name: 'settings', component: () => import('../views/Settings.vue') },
    { path: '/setup', redirect: { name: 'home' } },
    { path: '/bot/:id', name: 'bot', component: () => import('../views/BotRedirect.vue') },

    ...['login', 'register', 'first-run'].map(name => ({
      path: '/' + name, name,
      component: () => import('../views/Login.vue'),
      meta: { public: true },
    })),
    { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
  ],
});

router.beforeEach(async (to) => {
  const session = useSession();
  if (!session.ready.value) {
    try {
      await session.refresh();
    } catch {
      return false;
    }
  }

  if (session.needsSetup.value) {
    return to.name === 'first-run' || { name: 'first-run' };
  }
  if (to.meta.public) {
    if (session.isAuthenticated.value) return { name: 'home' };
    return to.name === 'first-run' ? { name: 'login' } : true;
  }
  if (!session.isAuthenticated.value) {
    return { name: 'login', query: { next: to.fullPath } };
  }
  if (to.name === 'settings' && !session.isAdmin.value && Object.keys(to.query).length) {
    return { name: 'settings' };
  }
  return true;
});

export default router;
