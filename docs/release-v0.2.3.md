## Docker 部署（试用）

v0.2.3 新增 Linux AMD64 容器支持。镜像内置 Node.js、FFmpeg、Opus 和 SQLite，可离线加载。连接 TeamSpeak 和播放音乐仍需网络。

下载本页附件中的 `TSMusicBot-v0.2.3-docker-amd64.tar.gz` 和 `compose.yaml`，放入同一个独立目录，在该目录运行以下命令。

```bash
docker load -i TSMusicBot-v0.2.3-docker-amd64.tar.gz
docker compose up -d --no-build --pull never
docker compose ps
```

状态显示 `healthy` 后，打开 [本机控制台](http://127.0.0.1:3000) 创建管理员。默认只在宿主机回环地址开放控制台，网易云音乐和 QQ 音乐接口仅在容器内监听。

配置、账号、机器人和登录状态保存在命名卷 `bot-data`。重建容器时请保留原 Compose 项目名和数据卷，避免使用会删除数据卷的 `docker compose down -v`。

## 单文件版

Windows 单文件版将音乐服务和播放所需的临时文件放在实例自己的 `TSMusicBot/tmp/` 下，避免系统临时目录不可写时网易云接口启动失败。

- **Windows x64** 下载 `TSMusicBot-v0.2.3-windows-x64.exe`，双击运行。
- **Linux x64** 下载 `TSMusicBot-v0.2.3-linux-x64.run`，以普通用户执行 `bash TSMusicBot-v0.2.3-linux-x64.run`。

升级前先停止旧程序并备份 `TSMusicBot/config.json` 和 `TSMusicBot/data/`。继续使用单文件版时，把新程序放到原目录启动。切换到 Docker 时，原单文件版数据不会自动导入。

[部署说明](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/blob/v0.2.3/README.md) · [查看 v0.2.2 至 v0.2.3 的改动](https://github.com/C0SM1C-GeX/Teamspeak-Music-Bot/compare/v0.2.2...v0.2.3)
