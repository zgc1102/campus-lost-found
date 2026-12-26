# 双校园站点（THU / BCU）

入口：https://shiguangli.work/  
根页面是学校选择页，两个学校同时开放、互相独立。

| 学校 | 用户端 | 管理端 | API | 前端资源 |
|---|---|---|---|---|
| 清华 THU | `/thu/` | `/thu-admin` | `/api/` | `/web/assets/` |
| 北城 BCU | `/bcu/` | `/bcu-admin` | `/bcu-api/` | `/bcu-web/assets/` |

## 运行时隔离

- 清华服务：`/opt/lostfound`，systemd `lostfound`，端口 8000，原数据不变。
- 北城服务：`/opt/lostfound-bcu`，systemd `lostfound-bcu`，端口 8001，独立数据目录、独立管理员、独立知识库。
- 前端代码：清华在 `web/`；北城在 `web-bcu/`（从 `web` 派生，API 改 `/bcu-api`，资源改 `/bcu-web/`，页面文案和地图换成北城）。
- 北城前端把 `sg:` 本地存储键改成 `bcu:`，避免和清华在同一域名下共用 localStorage。
- 北城 3D 地图使用 `/web/assets/beicheng-3d-v11/index.html`；地图器在 `beicheng-3d/`。
- 根路径旧的 `/?tag=...` 会由选择页脚本转送到 `/thu/?tag=...`，兼容清华旧拾光码。
- 旧 `/admin` 重定向到 `/thu-admin`。

## 北城后端

- 代码目录 `/opt/lostfound-bcu`，来自同一 `server.py` 代码库，运行时做北城内容/地点/知识库适配。
- 环境变量：`SG_PORT=8001`、`PUBLIC_BASE_URL=https://shiguangli.work/bcu`、`SG_STARTUP_SKIP=1`。
- 北城知识库：`/opt/lostfound-bcu/data/kb/`（初入北城指南、平台使用指南、校园失物指南）。
- 北城管理员密码保存在服务器 `/opt/lostfound-bcu/private/管理员密码.txt`，不进入仓库。

## 部署注意

- Nginx 公共位置配置：`/etc/nginx/snippets/shiguangli-locations.conf`。
- 北城 API 通过 Nginx `/bcu-api/` 代理到 `127.0.0.1:8001`，并改写到后端 `/api/`。
- 根选择页文件：仓库 `landing.html`，服务器 `/opt/lostfound/index.html`。
- 管理端不共用：`/thu-admin`、`/bcu-admin`。
