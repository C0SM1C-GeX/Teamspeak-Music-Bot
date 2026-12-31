# TSMusicBot

TeamSpeak 音乐机器人与 Web 控制台。机器人以真实客户端身份加入 TeamSpeak 语音频道播放音乐；你可以在浏览器中搜索歌曲、管理播放队列和歌词，也可以为多个 TeamSpeak 服务器分别配置机器人。

当前支持 **TeamSpeak 3 / TeamSpeak 6**，音乐来源为 **网易云音乐** 与 **QQ 音乐**。

## 功能概览

- **多机器人管理**：创建、编辑、启动、停止和删除机器人实例；已启动的实例会在程序重启后恢复连接。
- **双音源**：网易云音乐与 QQ 音乐分开展示和检索，可按来源筛选歌曲、专辑、歌单和歌手内容。
- **完整播放控制**：播放、加入队列、下一首播放、暂停/恢复、切歌、音量、播放进度、进度条拖动、历史记录，以及顺序、列表循环、随机、随机循环四种模式。
- **页面体验**：发现、搜索、音乐库、歌单/专辑详情、歌词和设置页面；桌面端使用侧边导航，移动端使用底部导航和常驻迷你播放器。
- **账号登录**：网易云音乐、QQ 音乐均支持扫码登录或粘贴 Cookie；设置页提供从标准到超清母带的六档音质选择（实际可用档位由音源与账号权益决定）。
- **机器人状态展示**：可同步当前歌曲的头像、昵称、个人描述、走开状态和频道描述，也可在切歌时向频道发送“正在播放”消息。
- **控制台账号体系**：首次使用时创建管理员。普通用户可自助注册、选择机器人、点歌、控制播放和修改自己的密码。管理员还可配置机器人、共享音源和全局播放行为，管理成员及查看审计日志。
- **本地持久化**：用户、机器人配置、播放历史等存入 SQLite；音乐账号登录凭据单独保存在本机。

## 环境要求

- Windows x64 单文件版已内置 Node.js、FFmpeg、Opus 和 SQLite，部署时无需下载依赖。
- 从源码安装时推荐 [Node.js](https://nodejs.org/) 22 LTS（至少 22.12）。安装脚本会检查并按需安装。
- 可访问的 TeamSpeak 3 或 TeamSpeak 6 服务器，以及可用的 TeamSpeak 语音端口（通常为 `9987`）。
- 可以访问音乐服务及其接口；如果要使用个性化推荐、个人歌单、无损音质等功能，需要对应平台的账号及相应权益。

默认占用三个本地端口：Web 控制台 `3000`、网易云音乐接口 `3001`、QQ 音乐接口 `3200`。端口可在 [配置](#配置) 中修改。

## Windows 快速开始

### 1. 选择部署方式

**直接运行单文件版**

下载 [TSMusicBot-v0.2.3-windows-x64.exe](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/download/v0.2.3/TSMusicBot-v0.2.3-windows-x64.exe)，放到可写的独立文件夹，双击运行。首次运行会在旁边创建 `TSMusicBot\`，解压后启动服务并打开控制台。以后仍双击同一个文件。播放音乐和连接 TeamSpeak 需要网络。

- `TSMusicBot\config.json` 和 `TSMusicBot\data\` 保存配置、账号及登录凭据。单文件版默认独立运行，不会导入源码目录的配置。分发给其他人时只发送 EXE。
- Windows 单文件版使用 `TSMusicBot\tmp\` 存放音乐接口和播放器的临时文件。
- 升级前停止程序并备份配置和数据，再用新 EXE 替换原文件。程序会更新 `TSMusicBot\app\`，请勿将个人文件放在该目录中。
- 只解压可运行 `TSMusicBot-v0.2.3-windows-x64.exe --install-only`。启动但不打开浏览器可运行 `TSMusicBot-v0.2.3-windows-x64.exe --no-browser`。

**从源码安装**

解压项目后，双击 `scripts\setup.bat`，或在该目录的终端中运行：

```bat
scripts\setup.bat
```

脚本会依次：

1. 检查 Node.js，缺失或版本过旧时自动安装兼容版本；
2. 安装后端与前端依赖（中国大陆网络环境会自动切换 npm 镜像）；
3. 下载 Windows 所需的 FFmpeg 和 Opus 原生二进制；
4. 构建后端与 Web 控制台，并检查构建产物。

安装过程可能持续数分钟。过程与失败原因会写入项目根目录的 `setup.log`。安装成功后，不要再次执行安装脚本也可以直接启动。

> 需要手动安装依赖时，请在项目根目录执行 `npm install --ignore-scripts`、`node scripts/download-binaries.mjs`，再执行 `cd web && npm install && cd ..`；最后运行 `npm run build`。

### 2. 启动并创建管理员

单文件版已自动启动。从源码安装后，双击 `scripts\start.bat`，或在项目根目录运行：

```bat
npm start
```

启动后浏览器打开 [http://localhost:3000](http://localhost:3000)。如果实例还没有管理员，控制台会打开 `/first-run` 创建首位管理员，成功后自动进入首页。已有管理员时，未登录的访客会看到登录页，点击登录按钮下方的“注册普通用户”即可创建成员账号。注册或登录普通账号后直接进入首页。

新设置的控制台密码长度为 6–16 位，可使用英文字母、数字或特殊符号。输入不支持的字符时，页面会显示红字提示。原有密码仍可登录，修改或重置时按新规则设置。TeamSpeak 服务器和频道密码不受影响。

管理员首次进入空实例首页时，控制台会提示创建机器人。点击“稍后再说”可跳过，本次登录不再弹窗，首页保留“创建机器人”入口。首个机器人创建成功后，如果尚未登录音乐平台，点击弹窗中的“登录音源”即可继续。跳过后也可从首页继续登录。

保持启动终端开启；关闭窗口或按 `Ctrl+C` 会停止服务和音乐播放。

### 3. 添加 TeamSpeak 机器人

管理员点击引导中的“创建机器人”，或从“设置 → 机器人”打开创建表单，填写以下信息。

- **名称**：控制台中用于区分机器人的显示名称；
- **服务器地址与端口**：TeamSpeak 服务器地址，端口默认为 `9987`；
- **昵称**：机器人在 TeamSpeak 中的昵称（3–30 个字符）；
- **默认频道、频道密码、服务器密码**：可按需填写，均可留空；
- 可选：上传机器人自定义头像；创建后也可使用专辑封面作为头像。

保存后，如果尚未登录音源，控制台会引导你登录音乐服务。准备就绪后在“设置 → 机器人”点击“启动”。机器人会以客户端身份加入服务器，并出现在所选频道中。你可以创建多个机器人，分别连接不同服务器或同一服务器的不同频道。

> 机器人的 TeamSpeak 身份会在重启时复用。若机器人无法加入频道，请检查地址、端口、服务器/频道密码，以及频道权限、目标频道是否存在、防火墙是否允许语音连接。

### 4. 登录音乐账号

管理员在“设置 → 音乐服务”中选择网易云音乐或 QQ 音乐，用对应手机 App 扫码确认，也可粘贴该平台的登录 Cookie。

两个平台的账号相互独立，可以只登录其中一个。不登录也可以使用基础搜索与播放。个性化推荐、个人歌单、Personal FM 和高音质等能力依赖登录状态及账号权益。登录凭据保存在本机 `data/cookies/`，退出音乐账号会清除对应凭据。

### 5. 开始点歌

在机器人所在的 TeamSpeak 频道发送文字消息。默认前缀为 `!`，例如：

```text
!play 海阔天空
!play -q 晴天
!queue
!next
!help
```

带 `-q` 时使用 QQ 音乐检索，否则使用网易云音乐。在频道发送 `!help` 可以查看当前可用命令；也可以在 Web 控制台的搜索页直接选择歌曲、加入队列或点击播放。

## Linux 部署

### 下载一个文件并启动

适用于 Linux x64，要求 glibc 2.35 或更高版本、Bash、tar、gzip、flock 和常用系统工具。已在 Ubuntu 22.04 和 24.04 上验证。请使用普通用户，在可写且允许执行程序的目录操作。安装包内置 Node.js、FFmpeg、Opus、SQLite 和前后端，首次部署无需联网下载依赖。

下载 [TSMusicBot-v0.2.3-linux-x64.run](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/download/v0.2.3/TSMusicBot-v0.2.3-linux-x64.run) 后，执行一条命令即可启动。

```bash
bash TSMusicBot-v0.2.3-linux-x64.run
```

也可直接在服务器上下载并启动。

```bash
curl -fL --retry 3 -O https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/download/v0.2.3/TSMusicBot-v0.2.3-linux-x64.run
bash TSMusicBot-v0.2.3-linux-x64.run
```

首次运行会校验安装包、解压到旁边的 `TSMusicBot/app/` 并检查原生模块。以后运行同一命令直接启动，按 `Ctrl+C` 停止。只需解压时加 `--install-only`，查看版本时加 `--version`。

### 访问控制台

单文件版的控制台和两个音乐接口仅监听本机回环地址，默认端口依次为 `3000`、`3001`、`3200`。本机打开 [http://127.0.0.1:3000](http://127.0.0.1:3000) 创建管理员。部署在远程服务器时，在自己的电脑上运行以下命令，保持 SSH 连接后访问同一地址。

```bash
ssh -N -L 3000:127.0.0.1:3000 user@server
```

### 可选的后台服务

使用 systemd 用户会话时，可用以下命令代替前台启动。若已经在前台运行，请先按 `Ctrl+C` 停止。

```bash
bash TSMusicBot-v0.2.3-linux-x64.run --install-service
systemctl --user status tsmusicbot
journalctl --user -u tsmusicbot -f
```

服务会在用户会话启动时自动运行，请保留原路径下的安装包。需要在开机后无需登录就运行时，可由管理员为该用户启用 `loginctl enable-linger 用户名`。停止并取消自启可运行 `systemctl --user disable --now tsmusicbot`。

### 升级和迁移

先停止程序或执行 `systemctl --user stop tsmusicbot`，备份 `TSMusicBot/config.json` 和 `TSMusicBot/data/`。下载新版到原目录，使用新文件名运行启动命令。使用 systemd 服务时，若文件名发生变化，请用新文件重新执行 `--install-service` 更新启动路径。更新只替换 `app/`，请勿把个人文件放在里面。

原有源码部署仍可使用 `bash scripts/install.sh` 安装系统服务，或依次执行 `bash scripts/deploy.sh` 和 `bash scripts/start.sh` 在前台运行。单文件版不会自动迁移旧数据。迁移时先停止旧服务，将旧安装目录中的 `config.json` 和 `data/` 复制到新建的 `TSMusicBot/`，确认当前用户有读写权限后再启动。

### 从源码生成安装包

在已安装 Node.js 22、npm、curl 和 xz 工具的 Linux x64 构建机上执行以下命令。构建时需要联网，输出文件为 `bin/TSMusicBot-linux-x64.run`。验证脚本使用临时目录，需要本机默认三个端口空闲。

```bash
npm ci --ignore-scripts
npm --prefix web ci
npm run package:linux
npm run test:linux
```

## Docker 部署（v0.2.3 试用版）

适用于 Docker 的 Linux x64 容器，需使用 Docker Compose v2。在 Windows 上请切换到 Linux 容器模式。只需选择以下一种方式启动。

### 加载本地镜像

将 [TSMusicBot-v0.2.3-docker-amd64.tar.gz](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/download/v0.2.3/TSMusicBot-v0.2.3-docker-amd64.tar.gz) 和 [compose.yaml](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/download/v0.2.3/compose.yaml) 放到同一个独立目录，在该目录执行以下命令。加载和启动无需下载依赖，连接 TeamSpeak 和播放音乐仍需网络。

```bash
docker load -i TSMusicBot-v0.2.3-docker-amd64.tar.gz
docker compose up -d --no-build --pull never
```

### 从项目目录构建

在有 [Dockerfile](Dockerfile) 的项目根目录运行 `docker compose up -d --build`。默认从源码生成 Linux 安装包，需要访问 Docker Hub、npm、Node.js 和 GitHub。启动前会检查 FFmpeg、Opus 和 SQLite。

如果已有本版本的 Linux 安装包，把它放到 `bin/TSMusicBot-linux-x64.run`，在项目根目录的 `.env` 中添加一行 `PACKAGE_SOURCE=prebuilt`，再执行同一命令。此方式只需准备好 Ubuntu 24.04 基础镜像。

### 访问、数据与更新

- 执行 `docker compose ps`，状态为 `healthy` 后打开 [本机控制台](http://127.0.0.1:3000) 创建管理员。查看启动日志用 `docker compose logs -f tsmusicbot`。
- 仅 Web 和 WebSocket 映射到宿主机的 `127.0.0.1:3000`。要换用 8080，在 `.env` 添加 `TSMUSICBOT_PORT=8080` 后重新启动容器。保留容器内的 `webPort: 3000`。两个音乐接口只监听容器内的回环地址。
- 远程访问可使用上文的 SSH 隧道。创建 Bot 时填写容器能访问的 TeamSpeak 地址。若服务器运行在 Docker Desktop 宿主机上，可填写 `host.docker.internal`。容器里的 `127.0.0.1` 指向容器自身。
- 配置、SQLite 数据库、登录凭据和日志均保存在命名卷 `bot-data`，挂载于 `/var/lib/tsmusicbot`。停止服务用 `docker compose down`，加 `-v` 会删除数据卷。升级前先停服并备份卷，保留原部署目录和 Compose 项目名，再按所选方式更新镜像与 Compose 文件并启动。

开发者可在装有 Docker Compose v2 和 curl 的 Linux x64 机器上运行 `bash scripts/test-docker.sh`，验证首次启动、管理员创建与容器重建后的数据保留。测试使用独立的临时卷。

## Web 控制台

| 页面 | 主要用途 |
| --- | --- |
| 发现 `/` | 当前播放、私人 FM、每日推荐、推荐歌单、我的歌单；按网易云/QQ 切换可用来源 |
| 搜索 `/search` | 选择来源和结果类型（单曲、专辑、歌单），直接播放、加入队列或进入详情 |
| 音乐库 `/library` | 查看“我的歌单”和“最近播放” |
| 歌单 / 专辑 | 查看封面与简介、一键播放全部、浏览并播放其中的歌曲 |
| 歌词 `/lyrics` | 展示当前歌曲歌词与翻译，可点击歌词行跳转到对应进度 |
| 历史 `/history` | 回看最近播放的歌曲 |
| 设置 `/settings` | 个人账户和密码。仅管理员可管理机器人、音乐服务、播放行为、成员和审计日志 |

底部（移动端为常驻迷你播放器）提供播放/暂停、上一首/下一首、模式切换、音量、播放进度和队列操作。刷新页面或切换页面不会中断正在播放的音乐；同一控制台打开多个窗口时，播放状态会同步更新。

“设置 → 播放行为”中的**空闲超时**表示：当频道无人且机器人空闲达到设定分钟数时，机器人自动断开 TeamSpeak；填 `0` 表示不自动退出。该设置保存后立即生效，并写入 `config.json`。命令前缀在该页只读，如需修改请编辑配置文件后重启。

### 多人点歌与待播放列表

TeamSpeak 和网页共用当前机器人的播放列表。机器人按收到点歌请求的时间依次排队，先点先播。同一人可以连续点歌，搜索结果返回的快慢不影响顺序。每个机器人的列表独立，重启后清空。

- 在频道发送 `!add 歌名`、`!add -q 歌名`，或在网页点“添加到队列”。空闲时自动播放第一首，后续歌曲按点歌时间追加到队尾。
- 例如甲先点 A1、A2，乙再点 B1，甲最后点 A3，播放列表就是 A1 → A2 → B1 → A3。
- 打开底部播放器的“播放队列”，在“待播放”和“全部”之间切换，查看序号、点歌人和点歌时间。随机模式下列表仍按点歌时间排列，实际播放时从本轮未播歌曲中随机选择。
- 手动指定“下一首”可以插播。点击“播放”或使用 `!play` 会立即替换整个列表。

### 成员与审计（管理员）

- 在“设置 → 成员”创建成员账号、设置管理员/成员角色、重置密码。不能删除自己或唯一的管理员，最后一个管理员也不能被降级。
- “设置 → 审计日志”按时间倒序展示最近的管理操作，包括创建首位管理员、创建或删除成员、修改自己的密码、重置成员密码、变更角色，并支持刷新。审计日志仅管理员可见。

## TeamSpeak 命令

命令在机器人所在的 TeamSpeak 频道中以文本消息发送，前缀由 `config.json` 的 `commandPrefix` 决定，默认为 `!`。默认别名：`!p` = `!play`、`!n` = `!next`、`!s` = `!skip`。

### 播放与队列

| 命令 | 说明 |
| --- | --- |
| `!play <歌名>` | 搜索并立即播放第一首匹配歌曲，替换当前队列 |
| `!play -q <歌名>` | 从 QQ 音乐搜索并播放 |
| `!add <歌名>` | 按点歌时间加入队尾，空闲时立即播放 |
| `!playnext <歌名>`（别名 `!pn`） | 插入到当前歌曲之后播放；若当前空闲则立即播放 |
| `!pause` / `!resume` | 暂停 / 恢复播放 |
| `!next` / `!skip` / `!prev` | 下一首 / 下一首 / 上一首 |
| `!stop` | 停止播放并清空队列 |
| `!clear` | 清空队列并停止播放 |
| `!vol <0-100>` | 设置音量百分比 |
| `!mode <seq\|loop\|random\|rloop>` | 顺序（播完停止）、列表循环、随机（每首播放一次后停止）、随机循环 |
| `!queue [页码]`（也可用 `!list`） | 查看完整队列、当前曲目标记与点歌人，每页 8 首 |
| `!pending [页码]` | 只看本轮待播曲目，保留完整队列序号，可用于 `!remove` |
| `!remove <序号>` | 从队列移除指定位置的歌曲，序号从 1 开始，可用 `!queue` 查看 |
| `!now` | 查看正在播放的歌曲信息 |

### 歌单、内容与互动

| 命令 | 说明 |
| --- | --- |
| `!playlist <名称或 ID>` | 搜索并载入歌单；可用 `!playlist -q ...` 从 QQ 音乐获取 |
| `!album <名称或 ID>` | 搜索并载入专辑；可用 `!album -q ...` 从 QQ 音乐获取 |
| `!artist <歌手名>` | 搜索某歌手的歌曲并进入列表循环；可用 `!artist -q ...` 从 QQ 音乐获取 |
| `!fm` | 启动网易云音乐 Personal FM，需要先登录网易云账号 |
| `!lyrics` | 显示当前歌曲的歌词片段 |
| `!vote` | 在 TeamSpeak 频道中投票跳过当前歌曲，达到频道内听众的过半票数后切歌 |
| `!help` | 获取机器人内置的命令说明 |

所有带 `-q` 的命令都用 QQ 音乐作为本次来源；`!fm` 仅支持网易云音乐。`!play`、`!playlist`、`!album` 和 `!artist` 会用新内容替换当前队列，`!add` 和 `!playnext` 会保留当前播放。

> 当前版本的 TeamSpeak 文字命令没有按 TeamSpeak 身份组做权限隔离。能向机器人所在频道发送文字的客户端都可以执行命令；请把机器人放在受控频道，并只在可信服务器中使用。Web 控制台则有独立的管理员/成员权限与审计。

## 配置

配置保存在项目根目录的 `config.json`，程序启动时会自动补全缺失项并写回。可直接编辑以下常用字段；修改端口、前缀或别名等启动配置后需要重启程序（建议先停止服务再编辑）。

```json
{
  "webPort": 3000,
  "neteaseApiPort": 3001,
  "qqMusicApiPort": 3200,
  "commandPrefix": "!",
  "commandAliases": { "p": "play", "s": "skip", "n": "next" },
  "idleTimeoutMinutes": 0,
  "publicUrl": "",
  "trustProxy": false
}
```

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `webPort` | `3000` | Web 控制台与 WebSocket 监听端口 |
| `neteaseApiPort` | `3001` | 内置网易云音乐接口服务端口 |
| `qqMusicApiPort` | `3200` | 内置 QQ 音乐接口服务端口 |
| `commandPrefix` | `"!"` | TeamSpeak 文字命令前缀 |
| `commandAliases` | `p → play`、`s → skip`、`n → next` | 命令别名映射；键是别名，值是标准命令名，可自行增加映射 |
| `idleTimeoutMinutes` | `0` | 无人频道空闲超时分钟数，`0` 为关闭；可在设置页修改并即时写入 |
| `publicUrl` | `""` | 对外访问本控制台时使用的公开基础地址，用于分享链接；留空则使用浏览器当前地址 |
| `trustProxy` | `false` | 仅在可信反向代理之后运行时设为 `true`，让服务正确识别 HTTPS 协议、客户端地址和 Host；直接访问时不要开启 |

`locale`、`theme`、`autoReturnDelay`、`autoPauseOnEmpty`、`adminPassword`、`adminGroups` 是为兼容旧配置而保留的字段，当前版本不参与实际行为；管理员密码和账号应通过首次启动页面或控制台管理。

## 数据目录与安全

运行期间生成的文件：

| 路径 | 内容 |
| --- | --- |
| `data/tsmusicbot.db` | SQLite 数据库：管理员/成员、会话、机器人配置与 TeamSpeak 身份、播放历史、审计日志 |
| `data/cookies/` | 已登录的网易云音乐、QQ 音乐 Cookie，属于敏感凭据 |
| `data/avatars/` | 机器人自定义头像 |
| `data/logs/` | 运行日志 |
| `config.json` | 全局配置 |
| `web/dist/`、`dist/` | 构建产物，可重新生成 |

- 首次启动的用户由浏览器中的 `/first-run` 创建。程序没有默认管理员用户名或密码，也不要从网络上复制来源不明的 `data/` 或 `config.json`。
- 控制台面向本机使用；程序内置 HTTP 服务（不含 TLS）。如果需要让局域网或公网的其他设备访问，请通过可信反向代理发布 HTTPS、限制来源并配置防火墙，同时在可信代理后设置 `trustProxy: true`。不要在直接暴露到公网的端口上启用 `trustProxy`，也不要将控制台直接开放到不可信网络。
- Web 会话 Cookie 为服务端会话机制；登录、初始化和注册接口有频率限制。能访问登录页的人都可以注册成员账号，使用共享音源和控制播放，请限制控制台的访问范围。请使用强管理员密码，不与他人共用管理员账号；怀疑泄露时立刻修改密码或在“成员”中重置/删除账号。
- `.gitignore` 已忽略 `config.json`、`data/`、Cookie 与日志。不要把数据库、Cookie、日志或包含个人信息的配置提交到版本库。
- 备份或迁移前请先停止服务，再复制 `config.json` 与整个 `data/` 目录；恢复时保持程序已停止。删除 `data/` 会丢失账号、机器人、历史及已保存的音乐登录状态，且需要重新创建管理员。

## 开发

Windows 下完成一次安装并构建后：

```powershell
# 后端热重载（读取已构建的 web/dist 作为静态资源）
npm run dev

# 另开终端：前端 Vite 开发服务器，http://localhost:5173
cd web
npm run dev
```

Vite 会把 `/api` 和 `/ws` 代理到 `http://localhost:3000`，因此开发时请保持后端使用默认端口。前端修改后，生产启动需要 `npm run build` 重新生成 `web/dist`。

在已完成源码安装的 Windows x64 电脑上，运行 `npm run package:win` 生成 `bin\TSMusicBot.exe`。打包脚本使用系统 .NET Framework 编译器、当前 Node.js 及与其匹配的原生模块，按锁文件单独安装生产依赖。运行 `npm run test:win` 可在临时目录验证部署、启动和更新。

常用命令：

| 命令 | 用途 |
| --- | --- |
| `npm test` | 使用 Vitest 运行后端测试 |
| `npm run test:watch` | 监听模式运行后端测试 |
| `npx tsc --noEmit` | 后端 TypeScript 类型检查 |
| `npm run build:web` | 前端类型检查并构建到 `web/dist` |
| `npm run build` | 构建后端到 `dist/` 并构建前端 |
| `npm start` | 启动已构建的后端服务 |

新增音源适配时只需遵循 `src/music/provider.ts` 的 `MusicProvider` 接口，并在 `src/music/` 增加实现；当前产品入口、机器人命令、Web API 和界面只面向网易云音乐与 QQ 音乐。

### 目录结构

```text
teamspeak-music-bot/
├─ src/
│  ├─ audio/       音频播放、队列与播放模式
│  ├─ bot/         机器人实例、命令解析、多实例管理与状态同步
│  ├─ data/        配置、SQLite 数据库、头像与 Cookie 存储
│  ├─ music/       网易云/QQ 适配、音乐接口服务、登录与音质
│  ├─ ts-protocol/ TeamSpeak 客户端协议封装
│  └─ web/         Express API、会话鉴权、限流与 WebSocket
├─ web/            Vue 3 + Pinia + Vite 控制台（src/views 为页面）
├─ scripts/        Windows 和 Linux 安装、部署与启动脚本
├─ docs/           设计与开发记录（本地过程资料，不参与构建）
├─ config.json     本机配置（不纳入版本控制）
└─ data/           运行数据（不纳入版本控制）
```

## 常见问题

**双击 `setup.bat` 后安装失败？**  
查看根目录 `setup.log`。常见原因是网络无法访问 npm/二进制源、端口或代理设置异常，或 Node.js 安装被安全软件拦截。修复后重新运行安装脚本即可。

**打开控制台无法登录？**  
新数据目录首次访问会进入创建管理员页面；如果已经创建过账号，请使用当时设置的用户名和密码。遗忘密码时，可由其他管理员重置；如果这是唯一管理员，停止程序后备份并删除 `data/tsmusicbot.db` 会重置全部本机账号、机器人和历史，然后重新初始化。

**搜索得到歌曲但无法播放？**  
部分歌曲受版权、地区或账号权益限制，可能无法取得音频地址；请尝试其他歌曲或另一音源。优先检查“设置 → 音乐服务”中对应账号是否已登录、音质档位是否超出账号权益。QQ 与网易云各自只显示自己来源的内容，带 `-q` 的命令也不会自动跨源回退。

**机器人连接不上 TeamSpeak？**  
确认服务器地址、语音端口（默认 `9987`）和服务器密码；频道密码只在需要进入加密频道时填写。检查服务器是否允许该身份加入、频道是否存在以及网络防火墙是否放行语音端口。连接 TeamSpeak 6 服务器时可先确认服务器支持客户端连接；启动失败时查看 `data/logs/` 中的最新日志。

**机器人自动退出了频道？**  
检查“设置 → 播放行为 → 空闲超时”：频道无人且超过该时间后机器人会主动断开；改为 `0` 或更大分钟数并保存。若账号会话过期，也可能影响需要登录的内容播放。

**如何停止或升级？**  
在启动终端按 `Ctrl+C` 停止服务，再替换程序文件并重新执行 `setup.bat`；`config.json` 和 `data/` 是本地运行数据，升级时不要覆盖它们。升级前请备份。

## 许可

本项目采用 [MIT License](LICENSE)。使用网易云音乐、QQ 音乐和 TeamSpeak 时，请同时遵守对应服务的使用条款和版权要求。
