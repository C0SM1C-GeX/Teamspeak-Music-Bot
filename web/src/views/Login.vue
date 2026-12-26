<template>
  <main class="auth-page">
    <form class="auth-card" :aria-busy="loading" @submit.prevent="submit">
      <div class="auth-brand" aria-label="TSMusicBot">
        <SignalMark class="brand-mark" />
        <span class="brand-name">TSMusicBot</span>
      </div>

      <header class="auth-heading">
        <h1>{{ title }}</h1>
        <p v-if="firstRun" class="auth-hint">首次使用时，请先创建管理员账号，再连接 TeamSpeak。</p>
        <p v-else-if="creating" class="auth-hint">注册后即可为 TeamSpeak 频道点歌。</p>
      </header>

      <label class="field">
        <span>用户名</span>
        <input
          v-model="username"
          type="text"
          autocomplete="username"
          :placeholder="creating ? '设置用户名' : '请输入用户名'"
          :maxlength="creating ? 32 : undefined"
          autofocus
          required
        />
        <span v-if="creating" class="field-hint">3–32 位，可使用英文字母、数字、下划线、短横线和点。</span>
      </label>
      <label class="field">
        <span>密码</span>
        <input
          v-model="password"
          type="password"
          :autocomplete="creating ? 'new-password' : 'current-password'"
          :placeholder="creating ? `设置 ${PASSWORD_MIN}–${PASSWORD_MAX} 位密码` : '请输入密码'"
          :minlength="creating ? PASSWORD_MIN : undefined"
          :maxlength="creating ? PASSWORD_MAX : undefined"
          :aria-describedby="creating ? 'password-hint' : undefined"
          required
        />
        <PasswordHint v-if="creating" id="password-hint" :password="password" :confirm="confirm" />
      </label>

      <label v-if="creating" class="field">
        <span>确认密码</span>
        <input v-model="confirm" type="password" autocomplete="new-password"
          placeholder="再次输入密码" :minlength="PASSWORD_MIN" :maxlength="PASSWORD_MAX" required />
      </label>

      <p v-if="error" class="auth-error" role="alert">
        <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
        <span>{{ error }}</span>
      </p>

      <button type="submit" class="auth-submit" :disabled="loading">
        <Icon v-if="loading" :icon="mdiLoading" class="spin" aria-hidden="true" />
        {{ loading ? '正在提交…' : firstRun ? '创建管理员账号' : creating ? '注册并登录' : '登录' }}
      </button>
      <p v-if="!firstRun" class="auth-switch">
        {{ creating ? '已有账号？' : '还没有账号？' }}
        <RouterLink v-if="creating" to="/login">返回登录</RouterLink>
        <RouterLink v-else to="/register">注册普通用户</RouterLink>
      </p>
    </form>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SignalMark from '../components/SignalMark.vue';
import Icon from '../components/Icon.vue';
import { mdiAlertCircleOutline, mdiLoading } from '@mdi/js';
import { useSession } from '../composables/useSession.js';
import PasswordHint from '../components/PasswordHint.vue';
import { isValidPassword, PASSWORD_MIN, PASSWORD_MAX } from '../../../src/shared/consolePassword.js';

const route = useRoute();
const firstRun = route.name === 'first-run';
const creating = route.name !== 'login';
const title = firstRun ? '创建管理员' : creating ? '注册普通用户' : '登录音乐控制台';
const confirm = ref('');
const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);
const router = useRouter();
const session = useSession();

async function submit() {
  if (loading.value) return;
  error.value = '';
  if (creating && !/^[A-Za-z0-9_.-]{3,32}$/.test(username.value)) {
    error.value = '请按提示设置用户名。';
    return;
  }
  if (creating && !isValidPassword(password.value)) return;
  if (creating && password.value !== confirm.value) {
    error.value = '两次输入的密码不一致，请重新确认。';
    return;
  }
  loading.value = true;
  try {
    const action = firstRun ? 'setup' : creating ? 'register' : 'login';
    const success = await session.authenticate(action, username.value, password.value);
    const next = route.query.next;
    if (success && !creating && session.isAdmin.value && typeof next === 'string'
        && next.startsWith('/') && !next.startsWith('//')) {
      await router.replace(next);
    } else {
      await router.replace('/');
    }
  } catch (e) {
    error.value = e instanceof TypeError ? '无法连接服务器，请稍后重试。' : (e as Error).message;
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
}

.auth-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  max-width: 448px;
  padding: 32px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
}

.auth-brand {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 8px;
}
.brand-mark { color: var(--live); }
.brand-name { color: var(--text-strong); font-size: 18px; font-weight: 600; }

.auth-heading { margin: 8px 0 4px; }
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

.field-hint, .auth-switch {
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.6;
}
.field-hint { color: var(--text-muted); font-weight: 400; }
.auth-switch { text-align: center; }
.auth-switch a { color: var(--accent-soft); font-weight: 600; }
.auth-switch a:hover { text-decoration: underline; }

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--text-body);
  font-size: 13px;
  font-weight: 500;
}
.field input {
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--border-input);
  border-radius: var(--radius-sm);
  background: var(--bg-base);
  color: var(--text-body);
  font-size: 14px;
  font-weight: 400;
  transition: border-color var(--transition-fast);
}
.field input::placeholder { color: var(--text-muted); }
.field input:hover { border-color: var(--text-muted); }
.field input:focus-visible { border-color: var(--color-focus); outline: 1px solid var(--color-focus); outline-offset: 0; }

.auth-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 12px;
  border-left: 3px solid var(--danger-soft);
  border-radius: 0 var(--radius-xs) var(--radius-xs) 0;
  background: var(--danger-tint);
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.6;
}
.auth-error :deep(svg) { flex-shrink: 0; margin-top: 2px; color: var(--danger-soft); font-size: 18px; }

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
  color: var(--ink-inverse);
  font-size: 14px;
  font-weight: 600;
  transition: background-color var(--transition-fast), border-color var(--transition-fast);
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
  .auth-card { padding: 24px 20px; gap: 16px; }
  .auth-heading h1 { font-size: 24px; }
}
</style>
