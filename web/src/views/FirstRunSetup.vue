<template>
  <main class="auth-page">
    <form class="auth-card" :aria-busy="loading" @submit.prevent="submit">
      <div class="auth-brand" aria-label="TSMusicBot">
        <span class="brand-mark" aria-hidden="true">TS</span>
        <span class="brand-name">TSMusicBot</span>
      </div>

      <header class="auth-heading">
        <p class="auth-kicker">首次使用</p>
        <h1>创建管理员</h1>
        <p class="auth-hint">创建管理员账号，开始管理你的音乐机器人。该账号拥有控制台的全部权限。</p>
      </header>

      <label class="field">
        <span>用户名</span>
        <input
          v-model="username"
          type="text"
          autocomplete="username"
          placeholder="设置管理员用户名"
          autofocus
          required
        />
      </label>
      <label class="field">
        <span>密码</span>
        <input
          v-model="password"
          type="password"
          autocomplete="new-password"
          aria-describedby="password-rule"
          placeholder="设置登录密码"
          minlength="8"
          required
        />
        <span id="password-rule" class="field-hint">至少 8 位字符。</span>
      </label>
      <label class="field">
        <span>确认密码</span>
        <input
          v-model="confirm"
          type="password"
          autocomplete="new-password"
          placeholder="再次输入密码"
          minlength="8"
          required
        />
      </label>

      <p v-if="error" class="auth-error" role="alert">
        <Icon icon="mdi:alert-circle-outline" aria-hidden="true" />
        <span>{{ error }}</span>
      </p>

      <button type="submit" class="auth-submit" :disabled="loading">
        <Icon v-if="loading" icon="mdi:loading" class="spin" aria-hidden="true" />
        {{ loading ? '正在创建…' : '创建管理员账号' }}
      </button>
    </form>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import { useSession } from '../composables/useSession.js';

const username = ref('');
const password = ref('');
const confirm = ref('');
const error = ref('');
const loading = ref(false);
const router = useRouter();
const session = useSession();

async function submit() {
  if (loading.value) return;
  error.value = '';
  if (password.value !== confirm.value) {
    error.value = '两次输入的密码不一致，请重新确认。';
    return;
  }
  loading.value = true;
  try {
    await session.setup(username.value, password.value);
    router.replace('/');
  } catch (e) {
    error.value = (e as Error).message || '管理员账号创建失败，请稍后重试。';
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped lang="scss">
.auth-page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 32px 20px;
  background: var(--bg-base);
  background-image: var(--page-glow);
}

.auth-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 420px;
  padding: 32px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
}

.auth-brand {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 9px;
}
.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--accent);
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: #ffffff;
  box-shadow: 0 6px 20px rgba(107, 78, 244, 0.28);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.brand-name {
  color: var(--text-strong);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.auth-heading { margin: 2px 0 4px; }
.auth-kicker {
  margin-bottom: 7px;
  color: var(--accent-soft);
  font-size: 12px;
  letter-spacing: 0.1em;
}
.auth-heading h1 {
  color: var(--text-strong);
  font-size: 28px;
  font-weight: 600;
  line-height: 1.25;
}
.auth-hint {
  margin-top: 8px;
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.7;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: var(--text-body);
  font-size: 13px;
  font-weight: 500;
}
.field input {
  width: 100%;
  min-height: 46px;
  padding: 0 13px;
  border: 1px solid var(--text-muted);
  border-radius: var(--radius-sm);
  background: var(--bg-base);
  color: var(--text-body);
  font-size: 14px;
  font-weight: 400;
  transition: border-color var(--transition-fast);
}
.field input::placeholder { color: var(--text-muted); }
.field input:hover { border-color: var(--text-body); }
.field input:focus-visible { outline: 2px solid var(--accent-soft); outline-offset: 2px; }
.field-hint {
  margin-top: -2px;
  color: var(--text-body);
  font-size: 12px;
  font-weight: 400;
}

.auth-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-left: 3px solid var(--danger-soft);
  border-radius: 0 var(--radius-xs) var(--radius-xs) 0;
  background: var(--danger-tint);
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.6;
}
.auth-error :deep(svg) { flex-shrink: 0; margin-top: 2px; color: var(--danger-soft); font-size: 17px; }

.auth-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 48px;
  margin-top: 4px;
  border: 1px solid var(--accent);
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  transition: background var(--transition-fast), border-color var(--transition-fast);
}
.auth-submit:hover:not(:disabled) { border-color: var(--accent-hover); background: var(--accent-hover); }
.auth-submit:focus-visible { outline: 2px solid var(--accent-soft); outline-offset: 4px; }
.auth-submit:disabled {
  border-color: var(--border-subtle);
  background: var(--border-subtle);
  color: var(--text-muted);
  opacity: 1;
  cursor: progress;
}
.auth-submit :deep(svg) { font-size: 18px; }
.spin { animation: auth-spin 0.9s linear infinite; }
@keyframes auth-spin { to { transform: rotate(360deg); } }

@media (max-width: 480px) {
  .auth-page { padding: 20px 16px; }
  .auth-card { padding: 26px 22px; gap: 15px; }
  .auth-heading h1 { font-size: 26px; }
}
</style>
