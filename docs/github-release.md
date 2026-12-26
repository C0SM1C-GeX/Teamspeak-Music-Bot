# 手动推送到 GitHub 并发布 TSMusicBot 新版本

本文使用 Windows PowerShell 和 GitHub 网页。项目已经关联 [C0SM1C-GeX/Teamspeak-Music-Bot](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot)，默认分支为 `main`。无需重新执行 `git init` 或 `git remote add`。

- **只想上传修改**，按第 1、2 节操作即可。
- **要发布新版**，先把功能修改按第 1、2 节推送，再从第 3 节开始。示例从 `v0.2.1` 升到 `v0.2.2`，实际发布时请替换新旧版本号。
- `commit` 在本机保存一批修改，`push` 把提交上传到 GitHub，`tag` 标记某次提交，Release 提供更新说明和安装包。项目忽略整个 `bin/`，推送代码不会自动上传安装包。

每个命令块都请逐行运行。出现错误先停下处理，尤其不要在构建失败后使用上次留下的安装包。下面的变量在同一个 PowerShell 窗口中有效。

## 1. 检查本地仓库

在项目文件夹空白处右键，选择“在终端中打开”，或执行以下命令。

```powershell
Set-Location 'C:\Projt\teamspeak-music-bot-main\teamspeak-music-bot'
git --version
git remote -v
git status -sb
git fetch origin --tags
git log --oneline HEAD..origin/main
git log --oneline origin/main..HEAD
```

确认 `origin` 指向上述仓库，第一行状态为 `## main...origin/main` 或带有领先、落后提示。最后两条命令分别列出远端新增提交和本地尚未推送的提交。若当前在其他分支，先确认修改属于哪个分支。

- 远端有新提交且本地干净时，运行 `git pull --ff-only origin main`。
- 有未提交修改且远端领先时，先按下一节暂存并提交，再按第 8 节同步，最后推送。
- 首次提交若提示身份未知，依次运行 `git config user.name "你的署名"` 和 `git config user.email "你的 GitHub 已验证邮箱或 noreply 邮箱"`。这只设置当前仓库的提交署名。
- 首次推送若弹出浏览器，登录有仓库写入权限的 GitHub 账号并授权 Git Credential Manager。不要把密码或令牌写入仓库地址、脚本或文档。

## 2. 日常提交与推送

先看改动。`M` 表示修改，`??` 表示新增且尚未跟踪。`git diff` 不显示未跟踪文件的内容。

```powershell
git status --short
git diff
```

按文件选择本次要上传的内容。例如，以下命令只暂存播放器和队列页面，实际操作时换成自己的文件。新增文件也用 `git add`。只提交部分修改可用 `git add -p`。

```powershell
git add -- web/src/App.vue web/src/components/Player.vue web/src/components/Queue.vue
git diff --cached --stat
git diff --cached
git diff --cached --check
```

检查暂存内容，排除账号、Cookie、令牌、`config.json`、数据库、日志和本地运行目录。选错文件可用 `git restore --staged -- 文件路径` 取消暂存，工作区修改会保留。查看长输出时按 `q` 退出。

```powershell
git commit -m "调整播放器和播放队列界面"
git push origin main
git fetch origin
git rev-parse HEAD
git rev-parse origin/main
git status -sb
```

提交说明改成实际改动。两个提交哈希相同表示此时本地与远端一致。也可打开 [main 提交记录](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/commits/main/) 核对。其余未暂存文件仍在本机。只上传本手册时，暂存命令换为 `git add -- docs/github-release.md`。

## 3. 准备发布版本

确保 `git status --short` 没有输出，先处理所有遗留修改。使用 Windows x64、Node.js 22 x64（至少 22.12）、npm 和 .NET Framework 4.5+。关闭本项目正在运行的开发服务及沙盒测试程序，避免文件或端口被占用。不要清理正式实例。

```powershell
git fetch origin --tags
git pull --ff-only origin main
git tag --sort=-version:refname | Select-Object -First 5
node -p "process.version + ' ' + process.platform + '-' + process.arch"
npm.cmd --version
$version = '0.2.2'
$tag = "v$version"
git tag --list $tag
git ls-remote --tags origin "refs/tags/$tag"
```

最后两条应成功且均无输出。若标签已存在，查看 [历史发布](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases)，选择未使用的版本号。一般修复问题递增末位，新增兼容功能递增中间位，例如 `0.3.0`。

同步根目录和前端的版本及锁文件。以下命令把提交和打标签留给后续步骤。

```powershell
npm.cmd version $version --no-git-tag-version
npm.cmd --prefix web version $version --no-git-tag-version
git grep -n -F 'v0.2.1' -- README.md
```

用编辑器在 `README.md` 内将旧下载链接、文件名和启动示例中的 `v0.2.1` 更新为 `v0.2.2`。保留历史记录中的旧版本号。不要在整个仓库全局替换数字，协议代码和依赖可能碰巧使用相同数字。发布前这些新链接暂时无法下载。

```powershell
npm.cmd ci
npm.cmd --prefix web ci
npm.cmd test
npm.cmd run build
git status --short
```

`npm ci` 会按锁文件重装依赖。Windows 打包依赖本机原生模块，安装时不要加 `--ignore-scripts`。测试和构建全部通过后，提交版本信息。

```powershell
git add -- package.json package-lock.json web/package.json web/package-lock.json README.md
git diff --cached
git diff --cached --check
git commit -m "准备发布 $tag"
git push origin main
git fetch origin
$commit = git rev-parse HEAD
$commit
git rev-parse origin/main
git status --short
```

记录 `$commit` 的完整哈希。确认远端一致且工作区干净，直到双平台构建结束前不要改源码、切换分支或拉取其他提交。

## 4. 构建并验证两个平台

**打包前注意**，Windows 和 Linux 打包脚本都会在构建机上自动调用沙盒同步脚本，更新对应平台的程序，并可能清空 `../SandBox/TSMusicBot/` 中的测试数据。先关闭沙盒，确认路径，提前备份要保留的测试数据。GitHub Actions 在远端运行，下载 Linux 包后还需按第 5 节同步本机两个平台。

### Windows x64

```powershell
npm.cmd run package:win
npm.cmd run test:win
Get-Item .\bin\TSMusicBot.exe
```

测试脚本会在临时目录验证安装、启动和更新。若测试失败，解决后重新构建和验证。

### Linux x64（在 Windows 上通过 GitHub Actions 操作）

1. 打开 [Linux x64 package](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/actions/workflows/linux-package.yml)，点击 **Run workflow**，选择 `main`，确认运行。
2. 打开本次运行详情，点击提交链接，核对完整哈希与 `$commit` 相同。若其他人已更新 main，请重新确定发布提交，并以同一提交重新构建两端。
3. 等待 `build` 和 Ubuntu 22.04、24.04 两项 `test` 全部通过。只看到构建成功还不能确认测试通过。
4. 在该次运行底部 **Artifacts** 下载 `TSMusicBot-linux-x64`，保存到“下载”文件夹。当前工作流保留产物 7 天。若浏览器自动在文件名后加了编号，请把下方路径改为本次实际下载的 ZIP。

```powershell
$zip = "$HOME\Downloads\TSMusicBot-linux-x64.zip"
$unpack = Join-Path $env:TEMP ([guid]::NewGuid().ToString())
Expand-Archive -LiteralPath $zip -DestinationPath $unpack
Copy-Item -LiteralPath "$unpack\TSMusicBot-linux-x64.run" -Destination .\bin\TSMusicBot-linux-x64.run -Force
Get-Item .\bin\TSMusicBot-linux-x64.run
```

当前 [工作流配置](../.github/workflows/linux-package.yml) 只在 main 上修改工作流本身或匹配 `scripts/*linux*.sh` 的脚本时自动运行。普通源码推送和推送标签均不会触发自动发布。

如果有独立 Linux x64 构建机，也可在检出相同提交的干净副本中执行以下 Bash 命令。需要 Node.js 22、npm、curl、xz，具体环境见 [README](../README.md)。通过后将生成的 `bin/TSMusicBot-linux-x64.run` 复制回 Windows 项目的同名位置。

```bash
git rev-parse HEAD
npm ci --ignore-scripts && npm --prefix web ci
npm run package:linux
npm run test:linux
```

## 5. 同步沙盒并准备发布附件

**同步会删除 `../SandBox/TSMusicBot/` 下的测试账号、配置、登录状态、机器人和日志，并清理旧版安装包。** 先退出沙盒程序，确认该目录只用于测试。不要把正式实例放入沙盒。

```powershell
node scripts/copy-to-sandbox.mjs
Get-ChildItem ..\SandBox -Force
```

检查沙盒中只保留一份最新版 `TSMusicBot.exe` 和一份 `TSMusicBot-linux-x64.run`，没有旧测试实例。如有额外重复包，只处理确认属于本项目的旧包，保留无关文件。

保留 `bin/` 顶层的固定文件名，另建版本目录用于上传。若目录已经存在，先核对内容，避免混用旧附件。

```powershell
$out = ".\bin\$tag"
New-Item -ItemType Directory -Path $out -ErrorAction Stop
Copy-Item .\bin\TSMusicBot.exe "$out\TSMusicBot-$tag-windows-x64.exe"
Copy-Item .\bin\TSMusicBot-linux-x64.run "$out\TSMusicBot-$tag-linux-x64.run"
Get-ChildItem $out
Get-FileHash "$out\*" -Algorithm SHA256 | Format-List
```

保存两个 SHA256 值供发布后比对。不要用 `git add -f bin`，也不要上传沙盒、运行数据或 Actions 的 ZIP。

## 6. 给验证过的提交打标签

```powershell
git status --short
git show -s --oneline $commit
git log --oneline "v0.2.1..$commit"
git tag -a $tag $commit -m "TSMusicBot $tag"
git rev-list -n 1 $tag
```

第一条应无输出。日志范围中的 `v0.2.1` 换成上个正式版标签，用提交记录整理更新说明。最后一条输出应等于已记录的 `$commit`。确认后仅推送这一个标签。

```powershell
git push origin "refs/tags/$tag"
git ls-remote --tags origin "refs/tags/$tag*"
```

附注标签通常显示两行，带 `^{}` 的一行指向实际提交。若新开了终端，请重新设置 `$version`、`$tag`、`$out`，并把 `$commit` 设为先前记录的完整哈希。

## 7. 在 GitHub 网页发布 Release

1. 打开 [新建 Release](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/new)，在标签选择器中选择刚推送的 **已有标签** `v0.2.2`。
2. 标题填写 `TSMusicBot v0.2.2`。可选择上个标签并点击 **Generate release notes**，再根据实际改动整理中文说明。
3. 将 `bin\v0.2.2\` 中的两个文件拖到附件区，等待上传完成。逐字核对文件名与 README 链接。
   - `TSMusicBot-v0.2.2-windows-x64.exe`
   - `TSMusicBot-v0.2.2-linux-x64.run`
4. 正式版不勾选 **Set as a pre-release**，需要设为最新版本时选择 **Set as the latest release**。测试版应标记为预发布。
5. 可先点 **Save draft** 保存草稿。检查标签、说明和两个附件后点击 **Publish release**。GitHub 自动显示的 Source code 压缩包是源码。

### 更新说明模板

把尖括号及其中内容替换成真实信息，删除不适用的行。

```markdown
## 本次更新
- 新增了<功能及使用入口>。
- 修复了<具体场景下的问题>。

## 下载与启动
- Windows x64 用户下载 TSMusicBot-v0.2.2-windows-x64.exe，双击运行。
- Linux x64 用户下载 TSMusicBot-v0.2.2-linux-x64.run，执行 bash TSMusicBot-v0.2.2-linux-x64.run。

## 升级提醒
升级前请停止旧程序并备份原有 TSMusicBot 目录。
<填写本版配置变更、迁移步骤或已知问题。>
```

### 发布后验收

- 打开 [最新正式版](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/latest)，确认版本、标签和附件。预发布请从历史发布页查看。
- 从 GitHub 仓库首页 README 分别点击两个下载链接，将文件保存到空目录。使用下方命令计算下载文件哈希，与第 5 节逐个比对。示例假设下载到了默认下载目录。
- 确认两份文件均匹配，且 `git status -sb` 没有意外变更。

```powershell
Get-FileHash "$HOME\Downloads\TSMusicBot-$tag-windows-x64.exe" -Algorithm SHA256
Get-FileHash "$HOME\Downloads\TSMusicBot-$tag-linux-x64.run" -Algorithm SHA256
git status -sb
```

## 8. 常见问题

**推送被拒绝，出现 non-fast-forward。** 先确认所有本地工作已提交且工作区干净，再运行以下命令。不要强制覆盖远端。

```powershell
git fetch origin
git rebase origin/main
```

若有冲突，使用 `git status` 查找冲突文件，编辑并保留正确内容，删除冲突标记。依次执行 `git add -- 已解决的文件路径` 和 `git rebase --continue`，直至完成。想退出本次变基可运行 `git rebase --abort`。成功后重新测试并执行 `git push origin main`。提交哈希变化后，从第 3 节末尾重新记录哈希并重做双平台构建。

**提示 403 或分支保护。** 核对登录账号和仓库写权限。如果 main 要求合并请求，在本地提交后运行 `git switch -c release/v0.2.2` 和 `git push -u origin release/v0.2.2`，在 GitHub 创建指向 main 的 Pull Request。合并后执行 `git switch main`、`git fetch origin`。若本地 main 可快进，执行 `git pull --ff-only origin main`。若无法快进，可执行 `git switch --detach origin/main` 在远端合并结果上构建。重新记录提交哈希，确保两端都使用合并后的源码。

**标签已存在。** 用 `git show --no-patch v0.2.2` 核对提交。如果正确且尚未发布，直接选择已有标签。若已公开的标签指错提交或安装包有问题，使用新版本号修复发布，保留原标签。

**README 下载返回 404。** 检查 Release 是否仍为草稿、仓库访问权限、标签中的 `v`、附件的大小写和扩展名。下载地址格式为 `https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/releases/download/<标签>/<附件文件名>`。

更多操作细节可查阅 GitHub 官方文档中的[手动运行工作流](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)和[管理 Release](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)。
