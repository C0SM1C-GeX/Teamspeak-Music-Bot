<template>
  <div class="settings-page">
    <header class="page-heading">
      <h1>设置</h1>
    </header>

    <div class="settings-layout">
      <aside class="settings-nav" aria-label="设置分组">
        <button
          v-if="navItems.length > 1"
          type="button"
          class="nav-arrow"
          aria-label="向左滚动设置标签"
          aria-controls="settings-tabs"
          :disabled="!canScrollLeft"
          @click="pageTabs(-1)"
        >
          <Icon :icon="mdiChevronLeft" />
        </button>
        <nav id="settings-tabs" ref="tabStrip" class="settings-nav-inner" aria-label="设置导航" @scroll.passive="updateArrows">
          <button
            v-for="item in navItems"
            :key="item.id"
            type="button"
            class="nav-item"
            :aria-controls="item.id"
            :class="{ active: activeSection === item.id }"
            :aria-current="activeSection === item.id ? 'true' : undefined"
            @click="scrollToSection(item.id)"
          >
            <Icon :icon="item.icon" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </button>
        </nav>
        <button
          v-if="navItems.length > 1"
          type="button"
          class="nav-arrow"
          aria-label="向右滚动设置标签"
          aria-controls="settings-tabs"
          :disabled="!canScrollRight"
          @click="pageTabs(1)"
        >
          <Icon :icon="mdiChevronRight" />
        </button>
      </aside>

      <div class="settings-content">
        <!-- Account -->
        <section id="account" class="settings-card" aria-labelledby="account-title">
          <div class="section-heading">
            <h2 id="account-title">账户</h2>
            <p>当前登录身份与账户安全。</p>
          </div>

          <div class="account-summary">
            <div class="account-mark" aria-hidden="true">
              <Icon :icon="mdiAccountOutline" />
            </div>
            <dl class="account-facts">
              <div>
                <dt>用户名</dt>
                <dd>{{ session.currentUser.value?.username ?? '—' }}</dd>
              </div>
              <div>
                <dt>角色</dt>
                <dd>
                  <span class="role-badge">
                    {{ session.currentUser.value?.role === 'admin' ? '管理员' : '成员' }}
                  </span>
                </dd>
              </div>
            </dl>
            <button
              type="button"
              class="btn btn-secondary"
              :disabled="loggingOut"
              @click="onLogoutAccount"
            >
              <Icon :icon="mdiLogout" aria-hidden="true" />
              {{ loggingOut ? '正在退出…' : '退出登录' }}
            </button>
          </div>
          <p v-if="accountLogoutError" class="inline-error" role="alert">
            <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
            <span>{{ accountLogoutError }}</span>
          </p>

          <div class="sub-block">
            <div class="sub-heading">
              <h3>修改密码</h3>
              <p>更新后，其他已登录会话将失效。</p>
            </div>
            <form class="password-form" @submit.prevent="onChangeOwnPassword">
              <div class="field">
                <label for="own-old-password">当前密码</label>
                <input
                  id="own-old-password"
                  v-model="ownPw.old"
                  class="text-input"
                  type="password"
                  autocomplete="current-password"
                  required
                  @input="clearOwnPwFeedback"
                />
              </div>
              <div class="field">
                <label for="own-new-password">新密码</label>
                <input
                  id="own-new-password"
                  v-model="ownPw.new"
                  class="text-input"
                  type="password"
                  autocomplete="new-password"
                  :minlength="PASSWORD_MIN"
                  :maxlength="PASSWORD_MAX"
                  required
                  aria-describedby="own-new-password-hint"
                  @input="clearOwnPwFeedback"
                />
                <PasswordHint id="own-new-password-hint" :password="ownPw.new" :confirm="ownPw.confirm" />
              </div>
              <div class="field">
                <label for="own-confirm-password">确认新密码</label>
                <input
                  id="own-confirm-password"
                  v-model="ownPw.confirm"
                  class="text-input"
                  type="password"
                  autocomplete="new-password"
                  :minlength="PASSWORD_MIN"
                  :maxlength="PASSWORD_MAX"
                  required
                  @input="clearOwnPwFeedback"
                />
              </div>
              <p v-if="ownPwError" class="inline-error" role="alert">
                <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                <span>{{ ownPwError }}</span>
              </p>
              <p v-else-if="ownPwSuccess" class="inline-success" role="status">
                <Icon :icon="mdiCheckCircleOutline" aria-hidden="true" />
                <span>{{ ownPwSuccess }}</span>
              </p>
              <div class="form-footer">
                <button class="btn btn-primary" type="submit" :disabled="changingOwnPw">
                  {{ changingOwnPw ? '正在更新…' : '更新密码' }}
                </button>
              </div>
            </form>
          </div>
        </section>

        <!-- Bots -->
        <section v-if="session.isAdmin.value" id="bots" class="settings-card" aria-labelledby="bots-title">
          <div class="section-heading heading-with-action" :class="{ 'bots-empty': showEmptyBots }">
            <div>
              <h2 id="bots-title">机器人</h2>
              <p v-if="showEmptyBots">还没有机器人。创建后即可连接 TeamSpeak 服务器。</p>
              <p v-else>管理 TeamSpeak 连接和机器人配置。</p>
            </div>
            <button type="button" class="btn btn-primary" @click="openCreateBot">
              <Icon :icon="mdiPlus" aria-hidden="true" />
              创建机器人
            </button>
          </div>

          <div v-if="botsLoading && store.bots.length === 0" class="state-box" role="status">
            <Icon :icon="mdiLoading" class="spin" aria-hidden="true" />
            <span>正在读取机器人…</span>
          </div>
          <div v-else-if="botsLoadError && store.bots.length === 0" class="state-box" role="alert">
            <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
            <span>{{ botsLoadError }}</span>
            <button type="button" class="btn-link" @click="refreshBots()">重试</button>
          </div>
          <template v-else-if="store.bots.length">
            <p v-if="botsLoadError" class="inline-error" role="alert">
              <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
              <span>{{ botsLoadError }}</span>
              <button type="button" class="btn-link" @click="refreshBots()">重试</button>
            </p>
            <div class="bot-list">
              <div v-for="bot in store.bots" :key="bot.id" class="bot-row">
                <div class="bot-main">
                  <div class="bot-mark" aria-hidden="true"><Icon :icon="mdiRobotOutline" /></div>
                  <div class="bot-copy">
                    <span class="bot-name">{{ bot.name }}</span>
                    <span class="status-pill" :class="`is-${botStatusKey(bot)}`">
                      <Icon :icon="botStatusIcon(bot)" aria-hidden="true" />
                      {{ botStatusText(bot) }}
                    </span>
                  </div>
                </div>
                <div class="bot-actions">
                  <button
                    type="button"
                    class="btn btn-secondary btn-small"
                    @click="toggleBot(bot)"
                  >
                    <Icon :icon="bot.connected ? mdiStop : mdiPlay" aria-hidden="true" />
                    {{ bot.connected ? '停止' : '启动' }}
                  </button>
                  <button type="button" class="btn btn-secondary btn-small" @click="openEditBot(bot)">
                    <Icon :icon="mdiPencilOutline" aria-hidden="true" />
                    编辑
                  </button>
                  <div class="bot-more">
                    <button
                      type="button"
                      class="btn btn-secondary btn-small"
                      :aria-expanded="openBotMenuId === bot.id"
                      aria-haspopup="menu"
                      :aria-label="`${bot.name} 的更多操作`"
                      @click="toggleBotMenu(bot.id)"
                    >
                      <Icon :icon="mdiDotsHorizontal" aria-hidden="true" />
                      更多
                    </button>
                    <div v-if="openBotMenuId === bot.id" class="more-menu" role="menu">
                      <button
                        type="button"
                        class="more-item"
                        role="menuitem"
                        @click="requestDeleteBot(bot)"
                      >
                        <Icon :icon="mdiTrashCanOutline" aria-hidden="true" />
                        删除机器人
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="sub-block profile-block">
              <div class="sub-heading">
                <h3>TeamSpeak Profile 行为</h3>
                <p>控制机器人同步歌曲信息的方式；频道编辑提示音和新消息提示音会通知频道内的所有人。</p>
              </div>
              <div class="profile-list">
                <div v-for="bot in store.bots" :key="`profile-${bot.id}`" class="profile-row">
                  <button
                    type="button"
                    class="profile-toggle-head"
                    :aria-expanded="!!profileExpanded[bot.id]"
                    :aria-controls="`profile-panel-${bot.id}`"
                    @click="toggleProfileExpanded(bot.id)"
                  >
                    <Icon
                      :icon="profileExpanded[bot.id] ? mdiChevronDown : mdiChevronRight"
                      aria-hidden="true"
                    />
                    <span>{{ bot.name }}</span>
                  </button>
                  <div v-if="profileExpanded[bot.id]" :id="`profile-panel-${bot.id}`" class="profile-body">
                    <div v-if="profileLoadError[bot.id]" class="inline-error" role="alert">
                      <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                      <span>{{ profileLoadError[bot.id] }}</span>
                      <button type="button" class="btn-link" @click="loadProfileConfig(bot.id)">重试</button>
                    </div>
                    <div v-else-if="!profileConfigs[bot.id]" class="state-box compact" role="status">
                      <Icon :icon="mdiLoading" class="spin" aria-hidden="true" />
                      <span>正在读取 Profile 设置…</span>
                    </div>
                    <template v-else>
                      <div class="switch-grid">
                        <label v-for="t in PROFILE_TOGGLES" :key="t.key" class="switch-row">
                          <span class="switch-copy">
                            <span class="switch-label">{{ t.label }}</span>
                            <span class="switch-hint">{{ t.hint }}</span>
                            <span v-if="t.warning" class="switch-warning">
                              <Icon :icon="mdiVolumeHigh" aria-hidden="true" />
                              {{ t.warning }}
                            </span>
                          </span>
                          <input
                            type="checkbox"
                            class="switch-input"
                            :checked="profileConfigs[bot.id][t.key]"
                            @change="onProfileToggle(bot.id, t.key, $event)"
                          />
                          <span class="switch-control" aria-hidden="true"><span /></span>
                        </label>
                      </div>
                      <div class="profile-avatar-row">
                        <div class="switch-copy">
                          <span class="switch-label">自定义头像</span>
                          <span class="switch-hint">无论是否开启封面同步，停止播放时都会使用这张图。</span>
                        </div>
                        <CustomAvatarRow :bot-id="bot.id" />
                      </div>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </section>

        <!-- Music services -->
        <section v-if="session.isAdmin.value" id="music" class="settings-card" aria-labelledby="music-title">
          <div class="section-heading">
            <h2 id="music-title" tabindex="-1">音乐服务</h2>
            <p v-if="firstBotCreated && !neteaseAuth.loggedIn && !qqAuth.loggedIn" role="status">
              机器人已创建。请选择网易云音乐或 QQ 音乐，扫码或使用 Cookie 登录。登录后回到「机器人」启动它。
            </p>
            <p v-else>登录网易云音乐或 QQ 音乐账号，并设置默认音质。</p>
          </div>

          <div v-if="musicActionError" class="inline-error" role="alert">
            <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
            <span>{{ musicActionError }}</span>
          </div>
          <div v-if="authStatusError" class="inline-error" role="alert">
            <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
            <span>{{ authStatusError }}</span>
            <button type="button" class="btn-link" @click="checkAuthStatus()">重试</button>
          </div>

          <div class="provider-list">
            <!-- NetEase -->
            <article class="provider-panel" aria-labelledby="netease-heading">
              <header class="provider-head">
                <div class="provider-identity">
                  <div class="provider-mark" aria-hidden="true"><Icon :icon="mdiCloudOutline" /></div>
                  <div class="provider-copy">
                    <h3 id="netease-heading">网易云音乐</h3>
                    <div class="provider-account">
                      <template v-if="neteaseAuth.loggedIn">
                        <img
                          v-if="neteaseAuth.avatarUrl"
                          class="provider-avatar"
                          :src="neteaseAuth.avatarUrl"
                          alt=""
                          width="24"
                          height="24"
                        />
                        <span class="status-pill is-playing">
                          <Icon :icon="mdiCheckCircleOutline" aria-hidden="true" />
                          {{ neteaseAuth.nickname || '已登录' }}
                        </span>
                      </template>
                      <span v-else class="status-pill">
                        <Icon :icon="mdiCircleOutline" aria-hidden="true" />
                        未登录
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  v-if="neteaseAuth.loggedIn"
                  type="button"
                  class="btn btn-secondary btn-small"
                  :disabled="musicLogout === 'netease'"
                  @click="logoutMusic('netease')"
                >
                  <Icon :icon="mdiLogout" aria-hidden="true" />
                  {{ musicLogout === 'netease' ? '退出中…' : '退出登录' }}
                </button>
              </header>

              <div class="mode-switch" aria-label="网易云音乐登录方式">
                <button
                  type="button"
                  class="mode-button"
                  :class="{ active: neteaseLoginMode === 'qr' }"
                  :aria-pressed="neteaseLoginMode === 'qr'"
                  :disabled="neteaseQr.loading"
                  @click="startQrLogin('netease')"
                >
                  <Icon :icon="mdiQrcode" aria-hidden="true" />
                  扫码登录
                </button>
                <button
                  type="button"
                  class="mode-button"
                  :class="{ active: neteaseLoginMode === 'cookie' }"
                  :aria-pressed="neteaseLoginMode === 'cookie'"
                  @click="neteaseLoginMode = 'cookie'"
                >
                  <Icon :icon="mdiCookieOutline" aria-hidden="true" />
                  Cookie 登录
                </button>
              </div>

              <div v-if="neteaseLoginMode === 'qr'" class="login-panel qr-layout">
                <div v-if="neteaseQr.loading" class="state-box" role="status">
                  <Icon :icon="mdiLoading" class="spin" aria-hidden="true" />
                  <span>正在生成二维码…</span>
                </div>
                <template v-else-if="neteaseQr.error">
                  <div class="state-box" role="alert">
                    <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                    <span>{{ neteaseQr.error }}</span>
                    <button type="button" class="btn btn-secondary btn-small" @click="startQrLogin('netease')">
                      重新生成
                    </button>
                  </div>
                </template>
                <template v-else-if="neteaseQr.dataUrl">
                  <div class="qr-frame">
                    <img :src="neteaseQr.dataUrl" width="200" height="200" alt="网易云音乐登录二维码" />
                  </div>
                  <div class="qr-copy">
                    <p class="qr-title">使用网易云音乐 App 扫码</p>
                    <p class="qr-help">打开 App 的扫一扫，并在手机上确认登录。</p>
                    <div class="qr-status" :class="`is-${neteaseQr.status}`" role="status" aria-live="polite">
                      <Icon :icon="qrStatusIcon('netease')" aria-hidden="true" />
                      <span>{{ qrStatusText('netease') }}</span>
                      <button
                        v-if="neteaseQr.status === 'expired'"
                        type="button"
                        class="btn-link"
                        @click="startQrLogin('netease')"
                      >
                        重新生成
                      </button>
                    </div>
                  </div>
                </template>
              </div>
              <div v-else-if="neteaseLoginMode === 'cookie'" class="login-panel cookie-panel">
                <div class="field">
                  <label for="netease-cookie">网易云音乐登录 Cookie</label>
                  <textarea
                    id="netease-cookie"
                    v-model="neteaseCookie"
                    class="text-area"
                    rows="3"
                    spellcheck="false"
                    autocomplete="off"
                    placeholder="粘贴网易云音乐 Cookie…"
                    aria-describedby="netease-cookie-hint"
                    @input="clearCookieFeedback('netease')"
                  ></textarea>
                  <p id="netease-cookie-hint" class="field-hint">
                    Cookie 保存在机器人服务端，仅用于读取账号内容和播放音乐。
                  </p>
                </div>
                <p v-if="cookieUi.netease.error" class="inline-error" role="alert">
                  <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                  <span>{{ cookieUi.netease.error }}</span>
                </p>
                <p v-else-if="cookieUi.netease.success" class="inline-success" role="status">
                  <Icon :icon="mdiCheckCircleOutline" aria-hidden="true" />
                  <span>{{ cookieUi.netease.success }}</span>
                </p>
                <div class="form-footer">
                  <button
                    type="button"
                    class="btn btn-primary"
                    :disabled="cookieUi.netease.saving"
                    @click="saveCookie('netease')"
                  >
                    {{ cookieUi.netease.saving ? '正在保存…' : '保存并检查登录' }}
                  </button>
                </div>
              </div>
              <p v-else class="provider-idle">选择一种登录方式，登录后即可在发现页获取个性化内容。</p>
            </article>

            <!-- QQ Music -->
            <article class="provider-panel" aria-labelledby="qq-heading">
              <header class="provider-head">
                <div class="provider-identity">
                  <div class="provider-mark" aria-hidden="true"><Icon :icon="mdiMusicCircleOutline" /></div>
                  <div class="provider-copy">
                    <h3 id="qq-heading">QQ 音乐</h3>
                    <div class="provider-account">
                      <template v-if="qqAuth.loggedIn">
                        <img
                          v-if="qqAuth.avatarUrl"
                          class="provider-avatar"
                          :src="qqAuth.avatarUrl"
                          alt=""
                          width="24"
                          height="24"
                        />
                        <span class="status-pill is-playing">
                          <Icon :icon="mdiCheckCircleOutline" aria-hidden="true" />
                          {{ qqAuth.nickname || '已登录' }}
                        </span>
                      </template>
                      <span v-else class="status-pill">
                        <Icon :icon="mdiCircleOutline" aria-hidden="true" />
                        未登录
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  v-if="qqAuth.loggedIn"
                  type="button"
                  class="btn btn-secondary btn-small"
                  :disabled="musicLogout === 'qq'"
                  @click="logoutMusic('qq')"
                >
                  <Icon :icon="mdiLogout" aria-hidden="true" />
                  {{ musicLogout === 'qq' ? '退出中…' : '退出登录' }}
                </button>
              </header>

              <div class="mode-switch" aria-label="QQ 音乐登录方式">
                <button
                  type="button"
                  class="mode-button"
                  :class="{ active: qqLoginMode === 'qr' }"
                  :aria-pressed="qqLoginMode === 'qr'"
                  :disabled="qqQr.loading"
                  @click="startQrLogin('qq')"
                >
                  <Icon :icon="mdiQrcode" aria-hidden="true" />
                  扫码登录
                </button>
                <button
                  type="button"
                  class="mode-button"
                  :class="{ active: qqLoginMode === 'cookie' }"
                  :aria-pressed="qqLoginMode === 'cookie'"
                  @click="qqLoginMode = 'cookie'"
                >
                  <Icon :icon="mdiCookieOutline" aria-hidden="true" />
                  Cookie 登录
                </button>
              </div>

              <div v-if="qqLoginMode === 'qr'" class="login-panel qr-layout">
                <div v-if="qqQr.loading" class="state-box" role="status">
                  <Icon :icon="mdiLoading" class="spin" aria-hidden="true" />
                  <span>正在生成二维码…</span>
                </div>
                <template v-else-if="qqQr.error">
                  <div class="state-box" role="alert">
                    <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                    <span>{{ qqQr.error }}</span>
                    <button type="button" class="btn btn-secondary btn-small" @click="startQrLogin('qq')">
                      重新生成
                    </button>
                  </div>
                </template>
                <template v-else-if="qqQr.dataUrl">
                  <div class="qr-frame">
                    <img :src="qqQr.dataUrl" width="200" height="200" alt="QQ 音乐登录二维码" />
                  </div>
                  <div class="qr-copy">
                    <p class="qr-title">使用 QQ 音乐 App 扫码</p>
                    <p class="qr-help">打开 App 的扫一扫，并在手机上确认登录。</p>
                    <div class="qr-status" :class="`is-${qqQr.status}`" role="status" aria-live="polite">
                      <Icon :icon="qrStatusIcon('qq')" aria-hidden="true" />
                      <span>{{ qrStatusText('qq') }}</span>
                      <button
                        v-if="qqQr.status === 'expired'"
                        type="button"
                        class="btn-link"
                        @click="startQrLogin('qq')"
                      >
                        重新生成
                      </button>
                    </div>
                  </div>
                </template>
              </div>
              <div v-else-if="qqLoginMode === 'cookie'" class="login-panel cookie-panel">
                <div class="field">
                  <label for="qq-cookie">QQ 音乐登录 Cookie</label>
                  <textarea
                    id="qq-cookie"
                    v-model="qqCookie"
                    class="text-area"
                    rows="3"
                    spellcheck="false"
                    autocomplete="off"
                    placeholder="粘贴 QQ 音乐 Cookie…"
                    aria-describedby="qq-cookie-hint"
                    @input="clearCookieFeedback('qq')"
                  ></textarea>
                  <p id="qq-cookie-hint" class="field-hint">
                    Cookie 保存在机器人服务端，仅用于读取账号内容和播放音乐。
                  </p>
                </div>
                <p v-if="cookieUi.qq.error" class="inline-error" role="alert">
                  <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                  <span>{{ cookieUi.qq.error }}</span>
                </p>
                <p v-else-if="cookieUi.qq.success" class="inline-success" role="status">
                  <Icon :icon="mdiCheckCircleOutline" aria-hidden="true" />
                  <span>{{ cookieUi.qq.success }}</span>
                </p>
                <div class="form-footer">
                  <button
                    type="button"
                    class="btn btn-primary"
                    :disabled="cookieUi.qq.saving"
                    @click="saveCookie('qq')"
                  >
                    {{ cookieUi.qq.saving ? '正在保存…' : '保存并检查登录' }}
                  </button>
                </div>
              </div>
              <p v-else class="provider-idle">选择一种登录方式，登录后即可在发现页获取个性化内容。</p>
            </article>
          </div>

          <div class="sub-block quality-block">
            <div class="sub-heading">
              <h3>默认音质</h3>
              <p>选择播放时优先请求的音质，实际可用档位由音源和账号权益决定。</p>
            </div>
            <div class="quality-options" role="radiogroup" aria-label="默认音质">
              <button
                v-for="q in qualityLevels"
                :key="q.value"
                type="button"
                role="radio"
                :aria-checked="currentQuality === q.value"
                class="quality-option"
                :class="{ active: currentQuality === q.value }"
                :disabled="qualitySaving"
                @click="setQuality(q.value)"
              >
                <span class="quality-name">{{ q.label }}</span>
                <span class="quality-desc">{{ q.desc }}</span>
              </button>
            </div>
            <p v-if="qualityError" class="inline-error" role="alert">
              <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
              <span>{{ qualityError }}</span>
              <button type="button" class="btn-link" @click="loadQuality">重试</button>
            </p>
          </div>
        </section>

        <!-- Playback behaviour -->
        <section v-if="session.isAdmin.value" id="playback" class="settings-card" aria-labelledby="playback-title">
          <div class="section-heading">
            <h2 id="playback-title">播放行为</h2>
            <p>机器人空闲时的处理方式与现有命令入口。</p>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <label for="idle-timeout">空闲超时</label>
              <p>频道无人且机器人空闲时，等待自动断开的分钟数；填 0 表示不自动退出。</p>
            </div>
            <div class="setting-control">
              <div class="number-input-wrap">
                <input
                  id="idle-timeout"
                  v-model.number="idleTimeout"
                  class="text-input number-input"
                  type="number"
                  min="0"
                  step="1"
                  inputmode="numeric"
                  :disabled="idleSaving"
                  @input="clearIdleFeedback"
                />
                <span>分钟</span>
              </div>
              <button type="button" class="btn btn-primary" :disabled="idleSaving" @click="saveIdleTimeout">
                {{ idleSaving ? '正在保存…' : '保存' }}
              </button>
            </div>
          </div>
          <p v-if="idleError" class="inline-error" role="alert">
            <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
            <span>{{ idleError }}</span>
          </p>
          <p v-else-if="idleSuccess" class="inline-success" role="status">
            <Icon :icon="mdiCheckCircleOutline" aria-hidden="true" />
            <span>{{ idleSuccess }}</span>
          </p>

          <div class="setting-row is-static">
            <div class="setting-copy">
              <label for="command-prefix">命令前缀</label>
              <p>后端暂时没有提供命令前缀的保存接口，这里仅展示当前入口，修改不会同步到机器人。</p>
            </div>
            <div class="setting-control">
              <div class="number-input-wrap">
                <input
                  id="command-prefix"
                  v-model="commandPrefix"
                  class="text-input number-input"
                  type="text"
                  disabled
                  aria-describedby="command-prefix-note"
                />
              </div>
            </div>
          </div>
          <p id="command-prefix-note" class="field-hint">命令前缀目前为只读；如需更换，需要先在服务端接入配置能力。</p>
        </section>

        <!-- Members (admin only) -->
        <section v-if="session.isAdmin.value" id="members" class="settings-card" aria-labelledby="members-title">
          <div class="section-heading">
            <h2 id="members-title">成员</h2>
            <p>添加可以登录控制台的成员，管理角色与密码。</p>
          </div>

          <div class="member-list">
            <div v-if="userLoading && userList.length === 0" class="state-box" role="status">
              <Icon :icon="mdiLoading" class="spin" aria-hidden="true" />
              <span>正在读取成员…</span>
            </div>
            <div v-else-if="userLoadError && userList.length === 0" class="state-box" role="alert">
              <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
              <span>{{ userLoadError }}</span>
              <button type="button" class="btn-link" @click="loadUsers()">重试</button>
            </div>
            <div v-else-if="userList.length === 0" class="state-box">
              <span>还没有可管理的成员。</span>
            </div>
            <template v-else>
              <p v-if="userLoadError" class="inline-error" role="alert">
                <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                <span>{{ userLoadError }}</span>
                <button type="button" class="btn-link" @click="loadUsers()">重试</button>
              </p>
              <div v-for="u in userList" :key="u.id" class="member-row">
                <div class="member-main">
                  <div class="member-mark" aria-hidden="true"><Icon :icon="mdiAccountOutline" /></div>
                  <div class="member-copy">
                    <div class="member-name-line">
                      <span class="member-name">{{ u.username }}</span>
                      <span class="role-badge">{{ u.role === 'admin' ? '管理员' : '成员' }}</span>
                      <span v-if="session.currentUser.value && u.id === session.currentUser.value.id" class="self-badge">
                        本人
                      </span>
                    </div>
                    <span class="member-created">创建于 {{ formatDate(u.createdAt) }}</span>
                  </div>
                </div>
                <div class="member-actions">
                  <button type="button" class="btn btn-secondary btn-small" @click="openResetPassword(u)">
                    <Icon :icon="mdiLockReset" aria-hidden="true" />
                    重置密码
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary btn-small"
                    :disabled="changingRoleId === u.id || isLastAdmin(u)"
                    :title="isLastAdmin(u) ? '不能降级唯一的管理员' : (u.role === 'admin' ? '降级为成员' : '提升为管理员')"
                    @click="onToggleRole(u)"
                  >
                    <Icon :icon="mdiAccountCogOutline" aria-hidden="true" />
                    {{ u.role === 'admin' ? '降为成员' : '提升为管理员' }}
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary btn-small btn-icon"
                    :disabled="!!(session.currentUser.value && u.id === session.currentUser.value.id) || isLastAdmin(u)"
                    :title="session.currentUser.value && u.id === session.currentUser.value.id ? '不能删除自己' : (isLastAdmin(u) ? '不能删除唯一的管理员' : '删除成员')"
                    :aria-label="`删除成员 ${u.username}`"
                    @click="onDeleteUser(u)"
                  >
                    <Icon :icon="mdiTrashCanOutline" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </template>
          </div>
          <p v-if="userMutationError" class="inline-error" role="alert">
            <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
            <span>{{ userMutationError }}</span>
          </p>

          <div class="sub-block">
            <div class="sub-heading">
              <h3>添加成员</h3>
              <p>新成员可以使用这里设置的用户名和密码登录控制台。</p>
            </div>
            <form class="member-create-form" @submit.prevent="onCreateUser">
              <div class="field">
                <label for="new-member-username">用户名</label>
                <input
                  id="new-member-username"
                  v-model="newUser.username"
                  class="text-input"
                  autocomplete="off"
                  placeholder="3–32 个字符"
                  required
                  @input="clearUserMutationError"
                />
              </div>
              <div class="field">
                <label for="new-member-password">初始密码</label>
                <input
                  id="new-member-password"
                  v-model="newUser.password"
                  class="text-input"
                  type="password"
                  autocomplete="new-password"
                  :minlength="PASSWORD_MIN"
                  :maxlength="PASSWORD_MAX"
                  :placeholder="`${PASSWORD_MIN}–${PASSWORD_MAX} 位`"
                  aria-describedby="new-member-password-hint"
                  required
                  @input="clearUserMutationError"
                />
              </div>
              <div class="field">
                <label for="new-member-role">角色</label>
                <select id="new-member-role" v-model="newUser.role" class="text-input select-input">
                  <option value="member">成员</option>
                  <option value="admin">管理员</option>
                </select>
              </div>
              <button class="btn btn-primary member-create-button" type="submit" :disabled="creatingUser">
                <Icon :icon="mdiAccountPlusOutline" aria-hidden="true" />
                {{ creatingUser ? '正在创建…' : '添加成员' }}
              </button>
            </form>
            <PasswordHint id="new-member-password-hint" :password="newUser.password" />
          </div>
        </section>

        <!-- Audit (admin only) -->
        <section v-if="session.isAdmin.value" id="audit" class="settings-card" aria-labelledby="audit-title">
          <div class="section-heading heading-with-action">
            <div>
              <h2 id="audit-title">审计日志</h2>
              <p>查看最近的管理操作，按时间倒序排列。</p>
            </div>
            <button type="button" class="btn btn-secondary btn-small" :disabled="auditLoading" @click="loadAudit">
              <Icon :icon="mdiRefresh" :class="{ spin: auditLoading }" aria-hidden="true" />
              {{ auditLoading ? '正在刷新…' : '刷新' }}
            </button>
          </div>

          <div v-if="auditLoading && auditEntries.length === 0" class="state-box" role="status">
            <Icon :icon="mdiLoading" class="spin" aria-hidden="true" />
            <span>正在读取操作记录…</span>
          </div>
          <div v-else-if="auditLoadError && auditEntries.length === 0" class="state-box" role="alert">
            <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
            <span>{{ auditLoadError }}</span>
            <button type="button" class="btn-link" @click="loadAudit">重试</button>
          </div>
          <div v-else-if="auditEntries.length === 0" class="state-box">
            <span>暂无操作记录。</span>
          </div>
          <template v-else>
            <p v-if="auditLoadError" class="inline-error" role="alert">
              <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
              <span>{{ auditLoadError }}</span>
              <button type="button" class="btn-link" @click="loadAudit">重试</button>
            </p>
            <div class="audit-table" role="table" aria-label="操作审计记录">
              <div class="audit-row audit-head" role="row">
                <span role="columnheader">时间</span>
                <span role="columnheader">操作者</span>
                <span role="columnheader">动作</span>
              </div>
              <div v-for="e in auditEntries" :key="e.id" class="audit-row" role="row">
                <span class="audit-time" role="cell">{{ formatDateTime(e.timestamp) }}</span>
                <span class="audit-actor" role="cell">{{ e.actorUsername ?? '—' }}</span>
                <span class="audit-action" :class="auditActionClass(e.action)" role="cell">
                  {{ describeAction(e) }}
                </span>
              </div>
            </div>
          </template>
        </section>
      </div>
    </div>

    <!-- Bot create/edit dialog -->
    <Teleport v-if="session.isAdmin.value" to="body">
      <div
        v-if="botModal.open"
        class="modal-backdrop"
        @click.self="closeBotModal"
        @keydown.esc.stop="closeBotModal"
      >
        <div
          ref="botModalPanel"
          class="modal-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bot-modal-title"
          tabindex="-1"
        >
          <header class="modal-heading">
            <div>
              <p class="eyebrow">{{ botModal.mode === 'create' ? '新实例' : '机器人配置' }}</p>
              <h2 id="bot-modal-title">{{ botModal.mode === 'create' ? '创建机器人' : '编辑机器人' }}</h2>
            </div>
            <button
              type="button"
              class="icon-button"
              aria-label="关闭机器人弹窗"
              :disabled="botModal.saving"
              @click="closeBotModal"
            >
              <Icon :icon="mdiClose" aria-hidden="true" />
            </button>
          </header>
          <form class="modal-form" novalidate @submit.prevent="saveBot">
            <div class="modal-body">
              <div v-if="botModal.loading" class="state-box" role="status">
                <Icon :icon="mdiLoading" class="spin" aria-hidden="true" />
                <span>正在读取机器人配置…</span>
              </div>
              <template v-else>
                <div class="form-grid two">
                  <div class="field">
                    <label for="bot-name">名称</label>
                    <input
                      id="bot-name"
                      v-model="botForm.name"
                      class="text-input"
                      placeholder="我的音乐机器人"
                      autocomplete="off"
                      @input="botFormError = ''"
                    />
                  </div>
                  <div class="field">
                    <label for="bot-port">端口</label>
                    <input
                      id="bot-port"
                      v-model.number="botForm.serverPort"
                      class="text-input"
                      type="number"
                      min="1"
                      max="65535"
                      inputmode="numeric"
                      @input="botFormError = ''"
                    />
                  </div>
                </div>
                <div class="field">
                  <label for="bot-server">服务器地址</label>
                  <input
                    id="bot-server"
                    v-model="botForm.serverAddress"
                    class="text-input"
                    placeholder="ts.example.com"
                    autocomplete="off"
                    @input="botFormError = ''"
                  />
                </div>
                <div class="field">
                  <label for="bot-nickname">昵称</label>
                  <input
                    id="bot-nickname"
                    v-model="botForm.nickname"
                    class="text-input"
                    placeholder="MusicBot"
                    autocomplete="off"
                    aria-describedby="bot-nickname-hint"
                    @input="botFormError = ''"
                  />
                  <p id="bot-nickname-hint" class="field-hint">
                    3–30 个字符{{ botModal.mode === 'create' ? '，留空则使用名称' : '' }}。
                  </p>
                </div>
                <div class="field">
                  <label for="bot-channel">默认频道（可选）</label>
                  <input
                    id="bot-channel"
                    v-model="botForm.defaultChannel"
                    class="text-input"
                    placeholder="音乐频道"
                    autocomplete="off"
                  />
                </div>
                <div class="form-grid two">
                  <div v-if="botModal.mode === 'edit'" class="field">
                    <label for="bot-channel-password">频道密码（可选）</label>
                    <input
                      id="bot-channel-password"
                      v-model="botForm.channelPassword"
                      class="text-input"
                      type="password"
                      autocomplete="new-password"
                    />
                  </div>
                  <div class="field">
                    <label for="bot-server-password">服务器密码（可选）</label>
                    <input
                      id="bot-server-password"
                      v-model="botForm.serverPassword"
                      class="text-input"
                      type="password"
                      autocomplete="new-password"
                      placeholder="服务器有密码时填写"
                    />
                  </div>
                </div>
                <div class="field">
                  <span class="field-label">自定义头像（可选）</span>
                  <CustomAvatarRow v-if="botModal.mode === 'edit' && botModal.botId" :bot-id="botModal.botId" />
                  <AvatarUpload v-else v-model="newBotAvatar" />
                </div>
                <p v-if="botFormError" class="inline-error" role="alert">
                  <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                  <span>{{ botFormError }}</span>
                </p>
                <p v-if="botModal.mode === 'edit'" class="field-hint">
                  保存后需重启机器人，新的连接配置才会生效。
                </p>
              </template>
            </div>
            <footer class="modal-actions">
              <button type="button" class="btn btn-secondary" :disabled="botModal.saving" @click="closeBotModal">
                取消
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="botModal.loading || botModal.saving"
              >
                {{ botModal.saving ? '正在保存…' : (botModal.mode === 'create' ? '创建机器人' : '保存修改') }}
              </button>
            </footer>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Reset member password dialog -->
    <Teleport v-if="session.isAdmin.value" to="body">
      <div
        v-if="resetTarget"
        class="modal-backdrop"
        @click.self="closeResetModal"
        @keydown.esc.stop="closeResetModal"
      >
        <div
          ref="resetModalPanel"
          class="modal-panel modal-panel-small"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          tabindex="-1"
        >
          <header class="modal-heading">
            <div>
              <p class="eyebrow">成员密码</p>
              <h2 id="reset-modal-title">重置 {{ resetTarget.username }} 的密码</h2>
            </div>
            <button
              type="button"
              class="icon-button"
              aria-label="关闭重置密码弹窗"
              :disabled="resettingPw"
              @click="closeResetModal"
            >
              <Icon :icon="mdiClose" aria-hidden="true" />
            </button>
          </header>
          <form class="modal-form" novalidate @submit.prevent="onConfirmReset">
            <div class="modal-body">
              <div class="modal-note">
                <Icon :icon="mdiInformationOutline" aria-hidden="true" />
                <span>保存后，该成员的所有现有会话都会失效，需要重新登录。</span>
              </div>
              <div class="field">
                <label for="reset-member-password">新密码</label>
                <input
                  id="reset-member-password"
                  v-model="resetPassword"
                  class="text-input"
                  type="password"
                  autocomplete="new-password"
                  :minlength="PASSWORD_MIN"
                  :maxlength="PASSWORD_MAX"
                  aria-describedby="reset-member-password-hint"
                  @input="resetError = ''"
                />
                <PasswordHint id="reset-member-password-hint" :password="resetPassword" />
              </div>
              <p v-if="resetError" class="inline-error" role="alert">
                <Icon :icon="mdiAlertCircleOutline" aria-hidden="true" />
                <span>{{ resetError }}</span>
              </p>
            </div>
            <footer class="modal-actions">
              <button type="button" class="btn btn-secondary" :disabled="resettingPw" @click="closeResetModal">
                取消
              </button>
              <button type="submit" class="btn btn-primary" :disabled="resettingPw">
                {{ resettingPw ? '正在保存…' : '确认重置' }}
              </button>
            </footer>
          </form>
        </div>
      </div>
    </Teleport>

    <ConfirmDialog
      v-if="session.isAdmin.value"
      :open="showMusicGuide"
      title="机器人已创建，接下来登录音源"
      message="选择网易云音乐或 QQ 音乐，扫码或使用 Cookie 登录。你也可以稍后在首页继续。"
      confirm-label="登录音源"
      cancel-label="稍后再说"
      tone="primary"
      :icon="mdiMusicNoteOutline"
      @cancel="showMusicGuide = false"
      @confirm="goToMusic"
    />

    <ConfirmDialog
      v-if="session.isAdmin.value"
      :open="confirmDialog.open"
      :title="confirmDialog.title"
      :message="confirmDialog.message"
      :confirm-label="confirmDialog.confirmLabel"
      @cancel="cancelConfirm"
      @confirm="acceptConfirm"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Icon from '../components/Icon.vue';
import {
  mdiAccountCircleOutline,
  mdiAccountCogOutline,
  mdiAccountGroupOutline,
  mdiAccountOutline,
  mdiAccountPlusOutline,
  mdiAlertCircleOutline,
  mdiCellphone,
  mdiCheckCircleOutline,
  mdiChevronDown,
  mdiChevronLeft,
  mdiChevronRight,
  mdiCircleOutline,
  mdiClipboardTextClockOutline,
  mdiClose,
  mdiCloudOutline,
  mdiCookieOutline,
  mdiDotsHorizontal,
  mdiInformationOutline,
  mdiLanDisconnect,
  mdiLoading,
  mdiLockReset,
  mdiLogout,
  mdiMusicCircleOutline,
  mdiMusicNoteOutline,
  mdiPause,
  mdiPencilOutline,
  mdiPlay,
  mdiPlayCircleOutline,
  mdiPlus,
  mdiQrcode,
  mdiQrcodeScan,
  mdiRefresh,
  mdiRobotOutline,
  mdiStop,
  mdiTrashCanOutline,
  mdiVolumeHigh,
} from '@mdi/js';
import axios from 'axios';
import QRCode from 'qrcode';
import AvatarUpload from '../components/AvatarUpload.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import CustomAvatarRow from '../components/CustomAvatarRow.vue';
import { useSession } from '../composables/useSession.js';
import { usePlayerStore, type BotStatus } from '../stores/player.js';
import { getApiErrorMessage } from '../utils/apiError.js';
import { getTsNicknameError } from '../utils/tsNickname.js';
import PasswordHint from '../components/PasswordHint.vue';
import { isValidPassword, hasUnsupportedCharacter, PASSWORD_HINT, PASSWORD_MIN, PASSWORD_MAX } from '../../../src/shared/consolePassword.js';

const store = usePlayerStore();
const session = useSession();
const route = useRoute();
const router = useRouter();

type SectionId = 'account' | 'bots' | 'music' | 'playback' | 'members' | 'audit';
type ProviderPlatform = 'netease' | 'qq';
type QrStatus = 'waiting' | 'scanned' | 'confirmed' | 'expired';

const NAV_ITEMS: ReadonlyArray<{ id: SectionId; label: string; icon: string; adminOnly?: boolean }> = [
  { id: 'account', label: '账户', icon: mdiAccountCircleOutline },
  { id: 'bots', label: '机器人', icon: mdiRobotOutline, adminOnly: true },
  { id: 'music', label: '音乐服务', icon: mdiMusicNoteOutline, adminOnly: true },
  { id: 'playback', label: '播放行为', icon: mdiPlayCircleOutline, adminOnly: true },
  { id: 'members', label: '成员', icon: mdiAccountGroupOutline, adminOnly: true },
  { id: 'audit', label: '审计日志', icon: mdiClipboardTextClockOutline, adminOnly: true },
];
const navItems = computed(() => NAV_ITEMS.filter((item) => !item.adminOnly || session.isAdmin.value));
const activeSection = ref<SectionId>('account');
const tabStrip = ref<HTMLElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);
let tabResizeObserver: ResizeObserver | undefined;
let scrollRaf: number | null = null;

function updateArrows() {
  const strip = tabStrip.value;
  if (!strip) return;
  canScrollLeft.value = strip.scrollLeft > 1;
  canScrollRight.value = strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 1;
}

function pageTabs(direction: -1 | 1) {
  const strip = tabStrip.value;
  if (strip) strip.scrollBy({ left: direction * strip.clientWidth });
}

// Move only the tab strip. scrollIntoView here would also move the page.
function revealActiveTab() {
  const strip = tabStrip.value;
  if (!strip || strip.scrollWidth <= strip.clientWidth) return;
  const tab = strip.querySelector<HTMLElement>('[aria-current="true"]');
  if (!tab) return;
  strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2 });
}

watch(activeSection, revealActiveTab, { flush: 'post' });

function updateActiveSection() {
  const items = navItems.value;
  if (items.length === 0) return;
  let current = items[0].id;
  for (const item of items) {
    const el = document.getElementById(item.id);
    if (el && el.getBoundingClientRect().top <= 180) current = item.id;
  }
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  if (atBottom) current = items[items.length - 1].id;
  activeSection.value = current;
}

function onWindowScroll() {
  if (scrollRaf !== null) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = null;
    updateActiveSection();
  });
}

function scrollToSection(section: SectionId) {
  activeSection.value = section;
  const el = document.getElementById(section);
  if (!el) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
}

function applySectionFromQuery() {
  const requested = route.query.section;
  if (typeof requested !== 'string') return;
  if (navItems.value.some((item) => item.id === requested)) {
    scrollToSection(requested as SectionId);
  }
}

watch(() => route.query.section, () => {
  nextTick(applySectionFromQuery);
});

/* -------------------------------------------------------------------------- */
/* Confirmation dialog                                                        */
/* -------------------------------------------------------------------------- */

const confirmDialog = reactive({ open: false, title: '', message: '', confirmLabel: '确认' });
let confirmAction: (() => Promise<void> | void) | null = null;

function askConfirm(options: {
  title: string;
  message: string;
  confirmLabel: string;
  action: () => Promise<void> | void;
}) {
  confirmDialog.title = options.title;
  confirmDialog.message = options.message;
  confirmDialog.confirmLabel = options.confirmLabel;
  confirmAction = options.action;
  confirmDialog.open = true;
}

function cancelConfirm() {
  confirmDialog.open = false;
  confirmAction = null;
}

async function acceptConfirm() {
  const action = confirmAction;
  confirmDialog.open = false;
  confirmAction = null;
  if (action) await action();
}

/* -------------------------------------------------------------------------- */
/* Bots                                                                       */
/* -------------------------------------------------------------------------- */

const botsLoading = ref(false);
const firstBotCreated = ref(false);
const showMusicGuide = ref(false);

async function goToMusic() {
  showMusicGuide.value = false;
  if (route.query.section === 'music') scrollToSection('music');
  else await router.replace({ name: 'settings', query: { section: 'music' } });
  document.getElementById('music-title')?.focus({ preventScroll: true });
}
const botsLoadError = ref('');
const showEmptyBots = computed(() => !store.bots.length && !botsLoading.value && !botsLoadError.value);
const openBotMenuId = ref<string | null>(null);

function botStatusKey(bot: BotStatus): 'offline' | 'playing' | 'paused' | 'online' {
  if (!bot.connected) return 'offline';
  if (bot.playing) return 'playing';
  if (bot.paused) return 'paused';
  return 'online';
}

function botStatusText(bot: BotStatus): string {
  if (!bot.connected) return '离线';
  if (bot.playing) return '播放中';
  if (bot.paused) return '已暂停';
  return '在线';
}

function botStatusIcon(bot: BotStatus): string {
  if (!bot.connected) return mdiLanDisconnect;
  if (bot.playing) return mdiVolumeHigh;
  if (bot.paused) return mdiPause;
  return mdiCheckCircleOutline;
}

async function refreshBots(silent = false) {
  if (!silent) botsLoading.value = true;
  botsLoadError.value = '';
  try {
    await store.fetchBots();
  } catch (err) {
    botsLoadError.value = getApiErrorMessage(err, '无法读取机器人列表，请稍后重试。');
  } finally {
    if (!silent) botsLoading.value = false;
  }
}

function toggleBotMenu(botId: string) {
  openBotMenuId.value = openBotMenuId.value === botId ? null : botId;
}

function onDocumentClick(event: MouseEvent) {
  if (!openBotMenuId.value) return;
  const target = event.target;
  if (target instanceof Element && target.closest('.bot-more')) return;
  openBotMenuId.value = null;
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && openBotMenuId.value) openBotMenuId.value = null;
}

async function toggleBot(bot: BotStatus) {
  openBotMenuId.value = null;
  try {
    if (bot.connected) await store.stopBotInstance(bot.id);
    else await store.startBotInstance(bot.id);
    await refreshBots(true);
  } catch {
    // The store already surfaces start/stop errors as a toast.
  }
}

function requestDeleteBot(bot: BotStatus) {
  openBotMenuId.value = null;
  askConfirm({
    title: '删除机器人？',
    message: `“${bot.name}”及其连接配置将被永久删除，此操作无法撤销。`,
    confirmLabel: '删除机器人',
    action: async () => {
      try {
        await axios.delete(`/api/bot/${bot.id}`);
        if (store.activeBotId === bot.id) store.activeBotId = null;
        store.removeBotStatus(bot.id);
        delete profileConfigs[bot.id];
        delete profileExpanded[bot.id];
        delete profileLoadError[bot.id];
        await refreshBots(true);
        store.notify('机器人已删除', 'info');
      } catch (err) {
        store.notify(getApiErrorMessage(err, '删除机器人失败'), 'error');
      }
    },
  });
}

/* Bot create/edit dialog */

type BotModalMode = 'create' | 'edit';
const botModal = reactive({
  open: false,
  mode: 'create' as BotModalMode,
  botId: null as string | null,
  loading: false,
  saving: false,
});
const botModalPanel = ref<HTMLElement | null>(null);
const botForm = reactive({
  name: '',
  serverAddress: '',
  serverPort: 9987 as number | string,
  nickname: 'MusicBot',
  defaultChannel: '',
  channelPassword: '',
  serverPassword: '',
});
const botFormError = ref('');
const newBotAvatar = ref<string | null>(null);

watch(() => botModal.open, (isOpen) => {
  if (!isOpen) return;
  nextTick(() => botModalPanel.value?.focus());
});

function resetBotForm() {
  botForm.name = '';
  botForm.serverAddress = '';
  botForm.serverPort = 9987;
  botForm.nickname = 'MusicBot';
  botForm.defaultChannel = '';
  botForm.channelPassword = '';
  botForm.serverPassword = '';
  newBotAvatar.value = null;
  botFormError.value = '';
}

function openCreateBot() {
  resetBotForm();
  botModal.mode = 'create';
  botModal.botId = null;
  botModal.loading = false;
  botModal.saving = false;
  botModal.open = true;
}

function closeBotModal() {
  if (botModal.saving) return;
  botModal.open = false;
}

async function openEditBot(bot: BotStatus) {
  openBotMenuId.value = null;
  resetBotForm();
  botModal.mode = 'edit';
  botModal.botId = bot.id;
  botModal.loading = true;
  botModal.saving = false;
  botModal.open = true;
  botForm.name = bot.name;
  botForm.nickname = bot.name;
  try {
    const res = await axios.get(`/api/bot/${bot.id}/config`);
    if (!botModal.open || botModal.botId !== bot.id) return;
    botForm.serverAddress = res.data?.serverAddress ?? '';
    botForm.serverPort = res.data?.serverPort ?? 9987;
    botForm.nickname = res.data?.nickname ?? bot.name;
    botForm.defaultChannel = res.data?.defaultChannel ?? '';
    botForm.channelPassword = res.data?.channelPassword ?? '';
    botForm.serverPassword = res.data?.serverPassword ?? '';
  } catch {
    // Keep the defaults (nickname = bot name) when no saved config exists yet.
  } finally {
    if (botModal.botId === bot.id) botModal.loading = false;
  }
}

async function saveBot() {
  if (!botModal.open || botModal.loading || botModal.saving) return;
  const name = botForm.name.trim();
  const serverAddress = botForm.serverAddress.trim();
  const serverPort = Number(botForm.serverPort);
  if (!name || !serverAddress) {
    botFormError.value = '请填写名称和服务器地址。';
    return;
  }
  if (!Number.isInteger(serverPort) || serverPort < 1 || serverPort > 65535) {
    botFormError.value = '端口需为 1–65535 的整数。';
    return;
  }
  const nickname = botForm.nickname.trim() || (botModal.mode === 'create' ? name : '');
  const nicknameError = getTsNicknameError(nickname);
  if (nicknameError) {
    botFormError.value = `${nicknameError}，请修改昵称后再${botModal.mode === 'create' ? '创建' : '保存'}。`;
    return;
  }

  botFormError.value = '';
  botModal.saving = true;
  try {
    if (botModal.mode === 'create') {
      const firstBot = store.botsLoaded && store.bots.length === 0;
      const res = await axios.post('/api/bot', {
        name,
        serverAddress,
        serverPort,
        nickname,
        defaultChannel: botForm.defaultChannel.trim() || undefined,
        serverPassword: botForm.serverPassword || undefined,
        autoStart: false,
      });
      if (newBotAvatar.value && res.data?.id) {
        try {
          await axios.put(`/api/bot/${res.data.id}/avatar`, { dataUrl: newBotAvatar.value });
        } catch (err) {
          console.warn('failed to set avatar on new bot', err);
        }
      }
      botModal.open = false;
      if (firstBot && !neteaseAuth.loggedIn && !qqAuth.loggedIn && route.name === 'settings') {
        firstBotCreated.value = true;
        showMusicGuide.value = true;
      } else {
        store.notify('机器人已创建', 'info');
      }
      await refreshBots(true);
    } else {
      if (!botModal.botId) return;
      await axios.put(`/api/bot/${botModal.botId}`, {
        name,
        serverAddress,
        serverPort,
        nickname,
        defaultChannel: botForm.defaultChannel.trim(),
        channelPassword: botForm.channelPassword,
        serverPassword: botForm.serverPassword,
      });
      botModal.open = false;
      await refreshBots(true);
      store.notify('机器人设置已保存；重启机器人后生效', 'info');
    }
  } catch (err) {
    botFormError.value = getApiErrorMessage(
      err,
      botModal.mode === 'create' ? '创建机器人失败' : '保存机器人设置失败',
    );
  } finally {
    botModal.saving = false;
  }
}

/* TeamSpeak profile behaviour */

interface ProfileConfig {
  avatarEnabled: boolean;
  descriptionEnabled: boolean;
  nicknameEnabled: boolean;
  awayStatusEnabled: boolean;
  channelDescEnabled: boolean;
  nowPlayingMsgEnabled: boolean;
}

const PROFILE_TOGGLES: ReadonlyArray<{
  key: keyof ProfileConfig;
  label: string;
  hint: string;
  warning: string | null;
}> = [
  { key: 'avatarEnabled', label: '同步头像', hint: '使用专辑封面作为机器人头像。', warning: null },
  { key: 'descriptionEnabled', label: '同步个人描述', hint: '在机器人简介里显示当前播放的歌曲。', warning: null },
  { key: 'nicknameEnabled', label: '同步昵称', hint: '机器人昵称跟随歌名变化。', warning: null },
  { key: 'awayStatusEnabled', label: '走开状态', hint: '停止播放时把机器人设为“走开”。', warning: null },
  { key: 'channelDescEnabled', label: '更新频道描述', hint: '把“正在播放”信息写入频道描述。', warning: '会触发频道编辑提示音' },
  { key: 'nowPlayingMsgEnabled', label: '推送“正在播放”消息', hint: '切歌时在频道里发送一条文字消息。', warning: '会触发新消息提示音' },
];

const profileConfigs = reactive<Record<string, ProfileConfig>>({});
const profileExpanded = reactive<Record<string, boolean>>({});
const profileLoadError = reactive<Record<string, string | null>>({});

async function loadProfileConfig(botId: string) {
  if (profileConfigs[botId]) return;
  profileLoadError[botId] = null;
  try {
    const res = await axios.get(`/api/player/${botId}/profile`);
    if (!res.data || typeof res.data !== 'object' || typeof res.data.avatarEnabled !== 'boolean') {
      profileLoadError[botId] = '响应格式异常，请重试。';
      return;
    }
    profileConfigs[botId] = res.data;
  } catch (err) {
    profileLoadError[botId] = axios.isAxiosError(err) && err.response?.status === 404
      ? '机器人尚未加载，请先启动机器人。'
      : '加载失败，请重试。';
  }
}

function toggleProfileExpanded(botId: string) {
  profileExpanded[botId] = !profileExpanded[botId];
  if (profileExpanded[botId]) void loadProfileConfig(botId);
}

function onProfileToggle(botId: string, key: keyof ProfileConfig, event: Event) {
  const target = event.target as HTMLInputElement;
  void updateProfile(botId, key, target.checked);
}

async function updateProfile(botId: string, key: keyof ProfileConfig, value: boolean) {
  const cfg = profileConfigs[botId];
  if (!cfg) return;
  const previous = cfg[key];
  cfg[key] = value;
  try {
    const res = await axios.put(`/api/player/${botId}/profile`, { [key]: value });
    profileConfigs[botId] = res.data;
  } catch (err) {
    cfg[key] = previous;
    store.notify(getApiErrorMessage(err, '更新机器人行为设置失败，已恢复原设置'), 'error');
  }
}

/* -------------------------------------------------------------------------- */
/* Music services                                                             */
/* -------------------------------------------------------------------------- */

const neteaseCookie = ref('');
const qqCookie = ref('');
const musicLogout = ref<ProviderPlatform | null>(null);
const musicActionError = ref('');
const authStatusError = ref('');

const neteaseLoginMode = ref<'qr' | 'cookie' | null>(null);
const qqLoginMode = ref<'qr' | 'cookie' | null>(null);
const neteaseAuth = reactive({ loggedIn: false, nickname: '', avatarUrl: '' });
const qqAuth = reactive({ loggedIn: false, nickname: '', avatarUrl: '' });

interface QrState {
  loading: boolean;
  dataUrl: string;
  key: string;
  status: QrStatus;
  error: string;
  pollTimer: ReturnType<typeof setInterval> | null;
  polling: boolean;
  requestId: number;
}

function createQrState(): QrState {
  return {
    loading: false,
    dataUrl: '',
    key: '',
    status: 'waiting',
    error: '',
    pollTimer: null,
    polling: false,
    requestId: 0,
  };
}

const neteaseQr = reactive<QrState>(createQrState());
const qqQr = reactive<QrState>(createQrState());

const cookieUi = reactive<Record<ProviderPlatform, { saving: boolean; error: string; success: string }>>({
  netease: { saving: false, error: '', success: '' },
  qq: { saving: false, error: '', success: '' },
});

function getQrState(platform: ProviderPlatform): QrState {
  return platform === 'netease' ? neteaseQr : qqQr;
}

function isQrStatus(value: unknown): value is QrStatus {
  return value === 'waiting' || value === 'scanned' || value === 'confirmed' || value === 'expired';
}

function stopQrPoll(qr: QrState) {
  if (qr.pollTimer) clearInterval(qr.pollTimer);
  qr.pollTimer = null;
}

function qrStatusText(platform: ProviderPlatform): string {
  const qr = getQrState(platform);
  if (qr.status === 'scanned') return '已扫码，请在手机上确认登录。';
  if (qr.status === 'confirmed') return '登录成功，账号状态已更新。';
  if (qr.status === 'expired') return '二维码已过期，请重新生成。';
  return platform === 'netease' ? '请使用网易云音乐 App 扫码登录。' : '请使用 QQ 音乐 App 扫码登录。';
}

function qrStatusIcon(platform: ProviderPlatform): string {
  const qr = getQrState(platform);
  if (qr.status === 'confirmed') return mdiCheckCircleOutline;
  if (qr.status === 'expired') return mdiRefresh;
  if (qr.status === 'scanned') return mdiCellphone;
  return mdiQrcodeScan;
}

function applyAuth(target: { loggedIn: boolean; nickname: string; avatarUrl: string }, data: unknown) {
  const source = (data && typeof data === 'object' ? data : {}) as {
    loggedIn?: unknown;
    nickname?: unknown;
    avatarUrl?: unknown;
  };
  target.loggedIn = source.loggedIn === true;
  target.nickname = typeof source.nickname === 'string' ? source.nickname : '';
  target.avatarUrl = typeof source.avatarUrl === 'string' ? source.avatarUrl : '';
}

async function checkAuthStatus() {
  const [neteaseRes, qqRes] = await Promise.allSettled([
    axios.get('/api/auth/status', { params: { platform: 'netease' } }),
    axios.get('/api/auth/status', { params: { platform: 'qq' } }),
  ]);
  if (neteaseRes.status === 'fulfilled') applyAuth(neteaseAuth, neteaseRes.value.data);
  if (qqRes.status === 'fulfilled') applyAuth(qqAuth, qqRes.value.data);
  authStatusError.value = neteaseRes.status === 'rejected' || qqRes.status === 'rejected'
    ? '部分账号状态暂时无法刷新，请稍后重试。'
    : '';
}

async function startQrLogin(platform: ProviderPlatform) {
  const qr = getQrState(platform);
  if (platform === 'netease') neteaseLoginMode.value = 'qr';
  else qqLoginMode.value = 'qr';
  stopQrPoll(qr);
  qr.requestId += 1;
  const requestId = qr.requestId;
  qr.loading = true;
  qr.dataUrl = '';
  qr.key = '';
  qr.status = 'waiting';
  qr.error = '';
  qr.polling = false;
  try {
    const res = await axios.post('/api/auth/qrcode', { platform });
    if (requestId !== qr.requestId) return;
    const { qrUrl, qrImg, key } = res.data ?? {};
    if (!key) throw new Error('服务端未返回二维码标识。');
    let dataUrl = '';
    if (qrImg) {
      dataUrl = qrImg;
    } else {
      if (!qrUrl) throw new Error('服务端未返回二维码内容。');
      // Keep the QR dark-on-white with its quiet zone intact in both themes.
      dataUrl = await QRCode.toDataURL(qrUrl, {
        width: 240,
        margin: 2,
        color: { dark: '#000000', light: '#FFFFFF' },
      });
    }
    if (requestId !== qr.requestId) return;
    qr.key = String(key);
    qr.dataUrl = dataUrl;
    qr.loading = false;
    qr.pollTimer = setInterval(() => { void pollQrStatus(platform); }, 2000);
  } catch (err) {
    if (requestId !== qr.requestId) return;
    qr.loading = false;
    qr.dataUrl = '';
    qr.key = '';
    qr.error = getApiErrorMessage(err, '二维码生成失败，请稍后重试。');
  }
}

async function pollQrStatus(platform: ProviderPlatform) {
  const qr = getQrState(platform);
  const key = qr.key;
  if (!key || qr.loading || qr.polling) return;
  qr.polling = true;
  try {
    const res = await axios.get('/api/auth/qrcode/status', { params: { key, platform } });
    if (qr.key !== key) return;
    const status = res.data?.status;
    if (isQrStatus(status)) qr.status = status;
    if (qr.status === 'confirmed') {
      stopQrPoll(qr);
      await checkAuthStatus();
    } else if (qr.status === 'expired') {
      stopQrPoll(qr);
    }
  } catch {
    // Transient poll failures are retried on the next interval.
  } finally {
    if (qr.key === key) qr.polling = false;
  }
}

async function logoutMusic(platform: ProviderPlatform) {
  if (musicLogout.value) return;
  musicActionError.value = '';
  musicLogout.value = platform;
  try {
    await axios.post('/api/auth/logout', { platform });
    const qr = getQrState(platform);
    stopQrPoll(qr);
    qr.requestId += 1;
    qr.loading = false;
    qr.polling = false;
    qr.dataUrl = '';
    qr.key = '';
    qr.status = 'waiting';
    qr.error = '';
    if (platform === 'netease') {
      neteaseLoginMode.value = null;
      neteaseCookie.value = '';
    } else {
      qqLoginMode.value = null;
      qqCookie.value = '';
    }
    cookieUi[platform].error = '';
    cookieUi[platform].success = '';
    await checkAuthStatus();
    store.notify(platform === 'netease' ? '已退出网易云音乐账号' : '已退出 QQ 音乐账号', 'info');
  } catch (err) {
    musicActionError.value = getApiErrorMessage(err, '退出登录失败，请稍后重试。');
  } finally {
    musicLogout.value = null;
  }
}

function clearCookieFeedback(platform: ProviderPlatform) {
  cookieUi[platform].error = '';
  cookieUi[platform].success = '';
}

async function saveCookie(platform: ProviderPlatform) {
  const ui = cookieUi[platform];
  const cookie = (platform === 'netease' ? neteaseCookie.value : qqCookie.value).trim();
  ui.error = '';
  ui.success = '';
  if (!cookie) {
    ui.error = '请粘贴登录 Cookie 后再保存。';
    return;
  }
  ui.saving = true;
  try {
    await axios.post('/api/auth/cookie', { platform, cookie });
    await checkAuthStatus();
    ui.success = authStatusError.value
      ? 'Cookie 已保存，但账号状态暂时无法刷新，请稍后重试。'
      : 'Cookie 已保存，并已重新检查登录状态。';
  } catch (err) {
    ui.error = getApiErrorMessage(err, '保存 Cookie 失败，请稍后重试。');
  } finally {
    ui.saving = false;
  }
}

/* Audio quality */

const currentQuality = ref('exhigh');
const qualitySaving = ref(false);
const qualityError = ref('');
const qualityLevels = [
  { value: 'standard', label: '标准', desc: '128kbps MP3' },
  { value: 'higher', label: '较高', desc: '192kbps MP3' },
  { value: 'exhigh', label: '极高', desc: '320kbps MP3' },
  { value: 'lossless', label: '无损', desc: 'FLAC' },
  { value: 'hires', label: 'Hi-Res', desc: '高解析度' },
  { value: 'jymaster', label: '超清母带', desc: '最高质量' },
];

async function loadQuality() {
  if (qualitySaving.value) return;
  qualityError.value = '';
  try {
    const res = await axios.get('/api/music/quality');
    currentQuality.value = res.data?.netease || 'exhigh';
  } catch (err) {
    qualityError.value = getApiErrorMessage(err, '无法读取当前音质设置，当前显示为默认值。');
  }
}

async function setQuality(quality: string) {
  if (qualitySaving.value || quality === currentQuality.value) return;
  const previous = currentQuality.value;
  currentQuality.value = quality;
  qualityError.value = '';
  qualitySaving.value = true;
  try {
    await axios.post('/api/music/quality', { quality });
  } catch (err) {
    currentQuality.value = previous;
    qualityError.value = getApiErrorMessage(err, '音质设置保存失败，请稍后重试。');
  } finally {
    qualitySaving.value = false;
  }
}

/* -------------------------------------------------------------------------- */
/* Playback behaviour                                                         */
/* -------------------------------------------------------------------------- */

const idleTimeout = ref<number | string>(0);
const idleSaving = ref(false);
const idleError = ref('');
const idleSuccess = ref('');
const commandPrefix = ref('!');

function clearIdleFeedback() {
  idleError.value = '';
  idleSuccess.value = '';
}

async function loadIdleTimeout() {
  idleError.value = '';
  try {
    const res = await axios.get('/api/bot/settings');
    idleTimeout.value = res.data?.idleTimeoutMinutes ?? 0;
  } catch (err) {
    idleError.value = getApiErrorMessage(err, '无法读取空闲超时设置。');
  }
}

async function saveIdleTimeout() {
  if (idleSaving.value) return;
  const value = Number(idleTimeout.value);
  idleError.value = '';
  idleSuccess.value = '';
  if (!Number.isInteger(value) || value < 0) {
    idleError.value = '请输入 0 或更大的整数分钟数。';
    return;
  }
  idleSaving.value = true;
  try {
    await axios.post('/api/bot/settings', { idleTimeoutMinutes: value });
    idleTimeout.value = value;
    idleSuccess.value = '空闲超时设置已保存。';
  } catch (err) {
    idleError.value = getApiErrorMessage(err, '保存空闲超时设置失败，请稍后重试。');
  } finally {
    idleSaving.value = false;
  }
}

/* -------------------------------------------------------------------------- */
/* Own account                                                                */
/* -------------------------------------------------------------------------- */

const ownPw = reactive({ old: '', new: '', confirm: '' });
const ownPwError = ref('');
const ownPwSuccess = ref('');
const changingOwnPw = ref(false);
const loggingOut = ref(false);
const accountLogoutError = ref('');

function clearOwnPwFeedback() {
  ownPwError.value = '';
  ownPwSuccess.value = '';
}

async function onChangeOwnPassword() {
  clearOwnPwFeedback();
  if (ownPw.new !== ownPw.confirm) {
    ownPwError.value = '两次输入的新密码不一致，请重新确认。';
    return;
  }
  if (!isValidPassword(ownPw.new)) return;
  changingOwnPw.value = true;
  try {
    const res = await fetch('/api/session/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPassword: ownPw.old, newPassword: ownPw.new }),
    });
    if (!res.ok && res.status !== 204) {
      const body = await res.json().catch(() => ({}));
      throw new Error(typeof body.error === 'string' && body.error ? body.error : `修改密码失败（HTTP ${res.status}）`);
    }
    ownPw.old = '';
    ownPw.new = '';
    ownPw.confirm = '';
    ownPwSuccess.value = '密码已更新，其他会话已退出。';
  } catch (err) {
    ownPwError.value = (err as Error).message || '修改密码失败，请稍后重试。';
  } finally {
    changingOwnPw.value = false;
  }
}

async function onLogoutAccount() {
  if (loggingOut.value) return;
  loggingOut.value = true;
  accountLogoutError.value = '';
  try {
    await session.logout();
    await router.replace('/login');
  } catch (err) {
    accountLogoutError.value = getApiErrorMessage(err, '退出登录失败，请稍后重试。');
  } finally {
    loggingOut.value = false;
  }
}

/* -------------------------------------------------------------------------- */
/* Members (admin only)                                                       */
/* -------------------------------------------------------------------------- */

interface UserListEntry {
  id: string;
  username: string;
  createdAt: number;
  role: 'admin' | 'member';
}

const userList = ref<UserListEntry[]>([]);
const userLoading = ref(false);
const userLoadError = ref('');
const userMutationError = ref('');
const newUser = reactive({ username: '', password: '', role: 'member' as 'admin' | 'member' });
const creatingUser = ref(false);
const resetTarget = ref<UserListEntry | null>(null);
const resetModalPanel = ref<HTMLElement | null>(null);
const resetPassword = ref('');
const resetError = ref('');
const resettingPw = ref(false);
const changingRoleId = ref<string | null>(null);

watch(resetTarget, (target) => {
  if (!target) return;
  nextTick(() => resetModalPanel.value?.focus());
});

function clearUserMutationError() {
  userMutationError.value = '';
}

function isLastAdmin(user: UserListEntry): boolean {
  if (user.role !== 'admin') return false;
  return userList.value.filter((item) => item.role === 'admin').length <= 1;
}

function responseError(res: Response, fallback: string): Promise<string> {
  return res.json().then((body) => {
    const message = body && typeof body.error === 'string' ? body.error : '';
    return message || fallback;
  }).catch(() => fallback);
}

async function loadUsers(showLoading = true) {
  userLoadError.value = '';
  if (showLoading) userLoading.value = true;
  try {
    const res = await fetch('/api/users');
    if (!res.ok) throw new Error(await responseError(res, `读取成员失败（HTTP ${res.status}）`));
    const body = await res.json();
    userList.value = Array.isArray(body.users) ? body.users : [];
  } catch (err) {
    userLoadError.value = (err as Error).message || '读取成员失败，请稍后重试。';
  } finally {
    if (showLoading) userLoading.value = false;
  }
}

function onToggleRole(user: UserListEntry) {
  const newRole = user.role === 'admin' ? 'member' : 'admin';
  const roleLabel = newRole === 'admin' ? '管理员' : '成员';
  askConfirm({
    title: '更改成员角色？',
    message: `确认将 ${user.username} 切换为${roleLabel}？`,
    confirmLabel: '确认更改',
    action: async () => {
      userMutationError.value = '';
      changingRoleId.value = user.id;
      try {
        const res = await fetch(`/api/users/${user.id}/role`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: newRole }),
        });
        if (!res.ok && res.status !== 204) {
          throw new Error(await responseError(res, `更改角色失败（HTTP ${res.status}）`));
        }
        await loadUsers(false);
        store.notify(`${user.username} 已设为${roleLabel}`, 'info');
      } catch (err) {
        userMutationError.value = (err as Error).message || '更改角色失败，请稍后重试。';
      } finally {
        changingRoleId.value = null;
      }
    },
  });
}

async function onCreateUser() {
  if (creatingUser.value) return;
  if (!isValidPassword(newUser.password)) return;
  userMutationError.value = '';
  creatingUser.value = true;
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: newUser.username,
        password: newUser.password,
        role: newUser.role,
      }),
    });
    if (!res.ok) throw new Error(await responseError(res, `创建成员失败（HTTP ${res.status}）`));
    const createdName = newUser.username;
    newUser.username = '';
    newUser.password = '';
    newUser.role = 'member';
    await loadUsers(false);
    store.notify(`成员 ${createdName} 已创建`, 'info');
  } catch (err) {
    userMutationError.value = (err as Error).message || '创建成员失败，请稍后重试。';
  } finally {
    creatingUser.value = false;
  }
}

function onDeleteUser(user: UserListEntry) {
  askConfirm({
    title: '删除成员？',
    message: `确认删除成员 ${user.username}？其现有会话会失效，此操作无法撤销。`,
    confirmLabel: '删除成员',
    action: async () => {
      userMutationError.value = '';
      try {
        const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' });
        if (!res.ok && res.status !== 204) {
          throw new Error(await responseError(res, `删除成员失败（HTTP ${res.status}）`));
        }
        await loadUsers(false);
        store.notify(`成员 ${user.username} 已删除`, 'info');
      } catch (err) {
        userMutationError.value = (err as Error).message || '删除成员失败，请稍后重试。';
      }
    },
  });
}

function openResetPassword(user: UserListEntry) {
  resetTarget.value = user;
  resetPassword.value = '';
  resetError.value = '';
  resettingPw.value = false;
}

function closeResetModal() {
  if (resettingPw.value) return;
  resetTarget.value = null;
}

async function onConfirmReset() {
  const target = resetTarget.value;
  if (!target || resettingPw.value) return;
  if (!isValidPassword(resetPassword.value)) {
    resetError.value = hasUnsupportedCharacter(resetPassword.value) ? '' : PASSWORD_HINT;
    return;
  }
  resettingPw.value = true;
  resetError.value = '';
  try {
    const res = await fetch(`/api/users/${target.id}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword: resetPassword.value }),
    });
    if (!res.ok && res.status !== 204) {
      throw new Error(await responseError(res, `重置密码失败（HTTP ${res.status}）`));
    }
    resetTarget.value = null;
    store.notify(`已重置 ${target.username} 的密码`, 'info');
  } catch (err) {
    resetError.value = (err as Error).message || '重置密码失败，请稍后重试。';
  } finally {
    resettingPw.value = false;
  }
}

function formatDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* -------------------------------------------------------------------------- */
/* Audit log (admin only)                                                     */
/* -------------------------------------------------------------------------- */

interface AuditEntry {
  id: number;
  timestamp: number;
  actorId: string | null;
  actorUsername: string | null;
  targetUserId: string | null;
  targetUsername: string | null;
  action: string;
}

const auditEntries = ref<AuditEntry[]>([]);
const auditLoadError = ref('');
const auditLoading = ref(false);

async function loadAudit() {
  if (auditLoading.value) return;
  auditLoadError.value = '';
  auditLoading.value = true;
  try {
    const res = await fetch('/api/audit?limit=100');
    if (!res.ok) throw new Error(`读取审计日志失败（HTTP ${res.status}）`);
    const body = await res.json();
    auditEntries.value = Array.isArray(body.entries) ? body.entries : [];
  } catch (err) {
    auditLoadError.value = (err as Error).message || '读取审计日志失败，请稍后重试。';
  } finally {
    auditLoading.value = false;
  }
}

function formatDateTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function describeAction(entry: AuditEntry): string {
  const target = entry.targetUsername ?? entry.targetUserId ?? '—';
  switch (entry.action) {
    case 'admin.first_created': return `创建首位管理员 ${target}`;
    case 'user.created': return `创建用户 ${target}`;
    case 'user.deleted': return `删除用户 ${target}`;
    case 'user.password_reset': return `重置 ${target} 的密码`;
    case 'user.password_changed': return '修改自己的密码';
    case 'user.role_changed': return `变更 ${target} 的角色`;
    default: return `${entry.action} → ${target}`;
  }
}

function auditActionClass(action: string): string {
  if (action === 'user.deleted') return 'audit-action-danger';
  if (action === 'user.password_reset' || action === 'user.password_changed') return 'audit-action-muted';
  return 'audit-action-normal';
}

/* -------------------------------------------------------------------------- */
/* Lifecycle                                                                  */
/* -------------------------------------------------------------------------- */

onMounted(() => {
  if (tabStrip.value) {
    tabResizeObserver = new ResizeObserver(() => {
      revealActiveTab();
      updateArrows();
    });
    tabResizeObserver.observe(tabStrip.value);
  }
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  window.addEventListener('resize', onWindowScroll);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onDocumentKeydown);

  if (session.isAdmin.value) {
    void refreshBots().then(() => {
      if (route.name !== 'settings' || route.query.create !== '1' || !session.isAdmin.value) return;
      void router.replace({ name: 'settings', query: { section: 'bots' } });
      if (!botsLoadError.value && store.bots.length === 0) openCreateBot();
    });
    void checkAuthStatus();
    void loadQuality();
    void loadIdleTimeout();
    void loadUsers();
    void loadAudit();
  }

  nextTick(() => {
    applySectionFromQuery();
    updateActiveSection();
  });
});

onBeforeUnmount(() => {
  tabResizeObserver?.disconnect();
  window.removeEventListener('scroll', onWindowScroll);
  window.removeEventListener('resize', onWindowScroll);
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onDocumentKeydown);
  if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
  stopQrPoll(neteaseQr);
  stopQrPoll(qqQr);
});
</script>

<style lang="scss" scoped>
.settings-page {
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
}

.page-heading { margin-bottom: 24px; }
.page-heading h1 { font-size: var(--fs-hero); }
.eyebrow { color: var(--text-muted); font-size: 12px; }

.settings-layout {
  display: grid;
  grid-template-columns: 168px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.settings-nav {
  position: sticky;
  top: 24px;
  z-index: 5;
}

.settings-nav-inner {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-arrow { display: none; }

.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 14px;
  text-align: left;
  transition: background-color var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast);

  :deep(svg) {
    flex-shrink: 0;
    font-size: 18px;
  }

  &:hover {
    background: var(--bg-surface);
    color: var(--text-strong);
  }

  &.active {
    background: var(--accent-tint);
    border-color: var(--border-subtle);
    color: var(--text-strong);
    font-weight: 600;

    :deep(svg) {
      color: var(--accent-soft);
    }
  }
}

.settings-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.settings-card {
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  scroll-margin-top: 24px;
}

.section-heading {
  margin-bottom: 24px;

  h2 {
    font-size: 20px;
  }

  p {
    margin-top: 8px;
    color: var(--text-body);
    font-size: 13px;
    line-height: 1.65;
  }
}

.heading-with-action {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;

  > div {
    min-width: 0;
  }

  > .btn {
    flex-shrink: 0;
  }
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  transition: background-color var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast);

  :deep(svg) {
    flex-shrink: 0;
    font-size: 18px;
  }
}

.btn-primary {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--ink-inverse);

  &:hover:not(:disabled) {
    border-color: var(--accent-hover);
    background: var(--accent-hover);
  }
}

.btn-secondary {
  border-color: var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-strong);

  &:hover:not(:disabled) {
    border-color: var(--text-muted);
  }
}

.btn-small {
  min-height: 40px;
  padding: 0 12px;
  font-size: 13px;
}

.btn-icon {
  width: 40px;
  padding: 0;
}

.btn-link {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  padding: 0 2px;
  color: var(--accent-soft);
  font-size: 13px;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.inline-error,
.inline-success {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 16px;
  padding: 8px 12px;
  border-left: 3px solid var(--text-muted);
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;

  :deep(svg) {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--text-strong);
    font-size: 18px;
  }

  > .btn-link {
    flex-shrink: 0;
    min-height: 24px;
    margin-left: auto;
    color: var(--text-strong);
  }
}

.inline-success {
  border-left-color: var(--text-strong);
}

.state-box {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 92px;
  padding: 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 14px;
  text-align: center;

  :deep(svg) {
    font-size: 20px;
    color: var(--text-strong);
  }

  &.compact {
    min-height: 64px;
    justify-content: flex-start;
    text-align: left;
  }
}

.spin {
  animation: settings-spin 0.9s linear infinite;
}

@keyframes settings-spin {
  to { transform: rotate(360deg); }
}

.section-heading.bots-empty { margin-bottom: 0; }

.sub-block {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--border-subtle);
}

.sub-heading {
  margin-bottom: 16px;

  h3 {
    font-size: 16px;
  }

  p {
    margin-top: 8px;
    color: var(--text-body);
    font-size: 13px;
    line-height: 1.65;
  }
}

/* Account */

.account-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);

  > .btn {
    margin-left: auto;
  }
}

.account-mark,
.bot-mark,
.member-mark {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-base);
  color: var(--text-strong);
  font-size: 22px;
}

.account-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  min-width: 0;

  dt {
    margin-bottom: 4px;
    color: var(--text-body);
    font-size: 12px;
  }

  dd {
    color: var(--text-strong);
    font-size: 15px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
}

.role-badge,
.self-badge {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xs);
  color: var(--text-body);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.self-badge {
  border-color: var(--text-muted);
  color: var(--text-strong);
}

.password-form {
  max-width: 620px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  margin-bottom: 16px;

  > label,
  > .field-label {
    color: var(--text-body);
    font-size: 13px;
    font-weight: 600;
  }
}

.field-hint {
  color: var(--text-body);
  font-size: 12px;
  line-height: 1.6;
}

.text-input,
.text-area {
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--border-input);
  border-radius: var(--radius-sm);
  background: var(--bg-base);
  color: var(--text-body);
  font-size: 14px;
  line-height: 1.5;
  outline: none;
  transition: border-color var(--transition-fast), background-color var(--transition-fast), color var(--transition-fast);

  &::placeholder {
    color: var(--text-muted);
  }

  &:hover:not(:disabled) {
    border-color: var(--text-body);
  }

  &:focus {
    border-color: var(--accent-soft);
    outline: 1px solid var(--color-focus);
    color: var(--text-strong);
  }

  &:disabled {
    background: var(--bg-surface);
    color: var(--text-body);
    opacity: 1;
    cursor: not-allowed;
  }
}

.text-area {
  min-height: 88px;
  resize: vertical;
}

.select-input {
  appearance: auto;
  cursor: pointer;
}

.form-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

/* Bots */

.bot-list {
  overflow: visible;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.bot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding: 16px 16px;

  & + .bot-row {
    border-top: 1px solid var(--border-subtle);
  }
}

.bot-main,
.member-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.bot-mark,
.member-mark {
  width: 38px;
  height: 38px;
  font-size: 20px;
}

.bot-copy {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  min-width: 0;
}

.bot-name,
.member-name {
  color: var(--text-strong);
  font-size: 15px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 26px;
  padding: 0 9px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xs);
  color: var(--text-body);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;

  :deep(svg) {
    font-size: 14px;
  }

  &.is-playing {
    border-color: var(--live-border);
    background: var(--live-tint);
    color: var(--live);
  }
}

.bot-actions,
.member-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.bot-more {
  position: relative;
}

.more-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 20;
  min-width: 176px;
  padding: 8px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  box-shadow: var(--shadow-floating);
}

.more-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 0 10px;
  border-radius: 4px;
  color: var(--text-strong);
  font-size: 13px;
  text-align: left;

  :deep(svg) {
    font-size: 18px;
  }

  &:hover {
    background: var(--bg-base);
  }
}

/* TeamSpeak profile */

.profile-block {
  margin-top: 24px;
}

.profile-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.profile-row + .profile-row {
  border-top: 1px solid var(--border-subtle);
}

.profile-toggle-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 48px;
  padding: 0 14px;
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 600;
  text-align: left;

  :deep(svg) {
    font-size: 20px;
    flex-shrink: 0;
  }

  &:hover {
    background: var(--bg-base);
  }
}

.profile-body {
  padding: 4px 16px 16px 44px;
}

.switch-grid {
  display: flex;
  flex-direction: column;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 13px 0;
  border-top: 1px solid var(--border-subtle);
  cursor: pointer;
}

.switch-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.switch-label {
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 600;
}

.switch-hint {
  color: var(--text-body);
  font-size: 12px;
  line-height: 1.6;
}

.switch-warning {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  color: var(--text-body);
  font-size: 12px;

  :deep(svg) {
    font-size: 14px;
    color: var(--text-strong);
  }
}

.switch-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.switch-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 28px;
  padding: 4px;
  border: 1px solid var(--border-input);
  border-radius: var(--radius-full);
  background: var(--bg-base);
  transition: background-color var(--transition-fast), border-color var(--transition-fast);

  span {
    display: block;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--text-body);
    transition: transform var(--transition-fast), background-color var(--transition-fast);
  }
}

.switch-input:checked + .switch-control {
  border-color: var(--live);
  background: var(--live);

  span {
    transform: translateX(16px);
    background: var(--live-ink);
  }
}

.switch-input:focus-visible + .switch-control {
  outline: 2px solid var(--accent-soft);
  outline-offset: 3px;
}

.profile-avatar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
}

/* Music services */

.provider-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.provider-panel {
  padding: 20px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-base);
}

.provider-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.provider-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.provider-mark {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-strong);
  font-size: 22px;
}

.provider-copy {
  min-width: 0;

  h3 {
    margin-bottom: 8px;
    font-size: 16px;
  }
}

.provider-account {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.provider-avatar {
  display: block;
  width: 24px;
  height: 24px;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  object-fit: cover;
}

.mode-switch {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 16px;
  padding: 4px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
}

.mode-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 4px;
  color: var(--text-body);
  font-size: 13px;
  font-weight: 600;

  :deep(svg) {
    font-size: 18px;
  }

  &:hover:not(:disabled) {
    color: var(--text-strong);
  }

  &.active {
    background: var(--accent);
    color: var(--ink-inverse);
  }
}

.login-panel {
  margin-top: 16px;
  padding: 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
}

.qr-layout {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 24px;
  min-height: 124px;

  > .state-box {
    flex: 1 1 280px;
  }
}

.qr-frame {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  padding: 16px;
  border-radius: var(--radius-sm);
  background: #ffffff;

  img {
    display: block;
    width: 200px;
    height: 200px;
    object-fit: contain;
  }
}

.qr-copy {
  flex: 1 1 220px;
  min-width: 0;
}

.qr-title {
  color: var(--text-strong);
  font-size: 15px;
  font-weight: 600;
}

.qr-help {
  margin-top: 8px;
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.7;
}

.qr-status {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.6;

  :deep(svg) {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--text-strong);
    font-size: 18px;
  }

  &.is-confirmed {
    color: var(--text-strong);
    font-weight: 600;
  }

  &.is-expired {
    color: var(--text-strong);
  }
}

.cookie-panel {
  .field {
    margin-bottom: 0;
  }
}

.provider-idle {
  margin-top: 16px;
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.7;
}

.quality-block {
  margin-top: 24px;
}

.quality-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.quality-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-height: 66px;
  padding: 12px 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-base);
  color: var(--text-body);
  text-align: left;
  transition: background-color var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast);

  &:hover:not(:disabled) {
    border-color: var(--text-muted);
    color: var(--text-strong);
  }

  &.active {
    border-color: var(--accent-soft);
    background: var(--accent-tint);
    color: var(--text-strong);
  }
}

.quality-name {
  color: inherit;
  font-size: 14px;
  font-weight: 600;
}

.quality-desc {
  font-size: 12px;
  line-height: 1.5;
}

/* Playback */

.setting-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px 28px;
  padding: 18px 0;

  & + .setting-row {
    border-top: 1px solid var(--border-subtle);
  }

  &.is-static {
    padding-bottom: 8px;
  }
}

.setting-copy {
  flex: 1 1 280px;
  min-width: 0;

  label,
  > .setting-label {
    display: block;
    color: var(--text-strong);
    font-size: 15px;
    font-weight: 600;
  }

  p {
    margin-top: 8px;
    color: var(--text-body);
    font-size: 13px;
    line-height: 1.7;
  }
}

.setting-control {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 8px;
}

.number-input-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-body);
  font-size: 13px;
}

.number-input {
  width: 112px;
  text-align: right;
}

/* Members */

.member-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.member-list > .state-box {
  border: 0;
}

.member-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 16px;

  & + .member-row {
    border-top: 1px solid var(--border-subtle);
  }
}

.member-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.member-name-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 8px;
}

.member-created {
  color: var(--text-body);
  font-size: 12px;
}

.member-list > .inline-error {
  margin: 12px 16px;
}

.member-create-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 130px auto;
  gap: 12px;
  align-items: end;

  .field {
    margin-bottom: 0;
  }
}

.member-create-button {
  margin-bottom: 0;
}

/* Audit */

.audit-table {
  border-top: 1px solid var(--border-subtle);
}

.audit-row {
  display: grid;
  grid-template-columns: 172px minmax(96px, 0.7fr) minmax(0, 2fr);
  gap: 16px;
  align-items: baseline;
  padding: 12px 4px;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 13px;
  line-height: 1.6;

  > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  &:last-child {
    border-bottom: 0;
  }
}

.audit-head {
  color: var(--text-body);
  font-size: 12px;
  font-weight: 600;
}

.audit-time,
.audit-actor {
  color: var(--text-body);
  font-variant-numeric: tabular-nums;
}

.audit-actor {
  color: var(--text-strong);
}

.audit-action {
  color: var(--text-body);
}

.audit-action-danger {
  color: var(--text-strong);
  font-weight: 600;
}

/* Dialogs */

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 250;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: var(--bg-modal-scrim);
}

.modal-panel {
  display: flex;
  flex-direction: column;
  width: min(660px, 100%);
  max-height: min(88vh, 880px);
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  box-shadow: var(--shadow-floating);
  outline: none;
}

.modal-panel-small {
  width: min(480px, 100%);
}

.modal-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 24px 24px 16px;
  border-bottom: 1px solid var(--border-subtle);

  h2 {
    margin-top: 4px;
    font-size: 20px;
    overflow-wrap: anywhere;
  }
}

.icon-button {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-strong);
  font-size: 22px;

  &:hover:not(:disabled) {
    border-color: var(--text-muted);
  }
}

.modal-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.modal-body {
  min-height: 0;
  overflow-y: auto;
  padding: 24px 24px 8px;
  overscroll-behavior: contain;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  padding: 16px 24px 20px;
  border-top: 1px solid var(--border-subtle);
}

.form-grid {
  display: grid;
  gap: 0 14px;

  &.two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.modal-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 16px;
  padding: 12px 12px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-base);
  color: var(--text-body);
  font-size: 13px;
  line-height: 1.65;

  :deep(svg) {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--text-strong);
    font-size: 18px;
  }
}

@media (max-width: 1100px) {
  .settings-layout {
    grid-template-columns: 168px minmax(0, 1fr);
    gap: 20px;
  }

  .settings-card {
    padding: 24px;
  }

  .member-create-form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .member-create-button {
    justify-self: start;
  }
}

@media (max-width: 900px) {
  .page-heading {
    margin-bottom: 20px;

    h1 {
      font-size: 26px;
    }
  }

  .settings-layout {
    display: block;
  }

  .settings-nav {
    display: flex;
    align-items: center;
    gap: 4px;
    top: var(--topbar-height);
    z-index: 30;
    margin: 0 -16px 18px;
    padding: 8px 16px;
    border-top: 1px solid var(--border-subtle);
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-base);
  }

  .nav-item:focus-visible { outline-offset: -2px; }

  .settings-nav-inner {
    position: relative;
    flex: 1;
    min-width: 0;
    flex-direction: row;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    padding: 2px 0;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .nav-item {
    flex: 1 0 auto;
    justify-content: center;
    gap: 4px;
    width: auto;
    min-height: 40px;
    padding: 0 4px;
    scroll-snap-align: start;
    border-color: var(--border-subtle);
    white-space: nowrap;

    &:only-child { flex: none; padding: 0 12px; }
  }

  .settings-card {
    scroll-margin-top: calc(var(--topbar-height) + 68px);
    padding: 24px;
  }

  .quality-options {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 639px) {
  .settings-nav { padding-inline: 8px; }

  .nav-arrow {
    display: grid;
    place-items: center;
    flex: 0 0 36px;
    height: 44px;
    border-radius: var(--radius-sm);
    color: var(--text-strong);
    font-size: 20px;

    &:disabled { opacity: 0.3; }
    &:hover:not(:disabled) { background: var(--hover-bg); }
  }

  // Fit whole tabs between the arrows, including the 4px gaps.
  .settings-nav-inner {
    --visible-tabs: 2;
    @media (min-width: 384px) { --visible-tabs: 3; }
    @media (min-width: 480px) { --visible-tabs: 4; }
    @media (min-width: 576px) { --visible-tabs: 5; }
  }
  .nav-item:not(:only-child) {
    flex: 0 0 calc((100% + 4px) / var(--visible-tabs) - 4px);
  }
}

@media (max-width: 640px) {
  .settings-card {
    padding: 20px 16px;
  }

  .heading-with-action {
    align-items: flex-start;
    flex-direction: column;

    > .btn {
      width: 100%;
    }
  }

  .account-summary {
    align-items: flex-start;

    > .btn {
      width: 100%;
      margin-left: 0;
    }
  }

  .bot-row,
  .member-row {
    align-items: stretch;
    flex-direction: column;
  }

  .bot-actions,
  .member-actions {
    width: 100%;
  }

  .bot-actions > .btn,
  .member-actions > .btn:not(.btn-icon) {
    flex: 1 1 auto;
  }

  .bot-more {
    flex: 1 1 auto;

    > .btn {
      width: 100%;
    }
  }

  .more-menu {
    left: 0;
    right: 0;
  }

  .profile-body {
    padding-left: 16px;
  }

  .provider-panel {
    padding: 16px;
  }

  .login-panel {
    padding: 16px;
  }

  .qr-layout {
    gap: 16px;
  }

  .qr-frame {
    margin: 0 auto;
  }

  .qr-copy {
    text-align: center;

    .qr-status {
      justify-content: center;
    }
  }

  .setting-control {
    width: 100%;

    > .btn {
      flex: 1 1 120px;
    }
  }

  .member-create-form,
  .form-grid.two {
    grid-template-columns: minmax(0, 1fr);
  }

  .member-create-button {
    width: 100%;
  }

  .audit-head {
    display: none;
  }

  .audit-row:not(.audit-head) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
  }

  .audit-time {
    grid-column: 1;
    grid-row: 1;
  }

  .audit-actor {
    grid-column: 2;
    grid-row: 1;
    text-align: right;
  }

  .audit-action {
    grid-column: 1 / -1;
    grid-row: 2;
    color: var(--text-strong);
  }

  .modal-backdrop {
    align-items: flex-end;
    padding: 0;
  }

  .modal-panel,
  .modal-panel-small {
    width: 100%;
    max-height: 92dvh;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    border-bottom: 0;
  }

  .modal-heading,
  .modal-body {
    padding-left: 16px;
    padding-right: 16px;
  }

  .modal-actions {
    padding: 14px 18px calc(16px + env(safe-area-inset-bottom, 0px));

    > .btn {
      flex: 1 1 120px;
    }
  }
}

@media (max-width: 420px) {
  .quality-options {
    grid-template-columns: minmax(0, 1fr);
  }

  .quality-option {
    min-height: 56px;
  }

  .bot-actions > .btn,
  .member-actions > .btn:not(.btn-icon) {
    flex-basis: 100%;
  }

  .bot-more {
    flex-basis: 100%;
  }

  .member-actions .btn-icon {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
