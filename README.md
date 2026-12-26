# 拾光里 · 校园失物招领与互助平台

> 2026 第九届传智杯全国大学生数智创新与 AI 应用大赛 · AI WEB 网页开发挑战赛 · B 组参赛作品  
> 学校：北京城市学院　信息学部  
> 团队成员：周冠晨（后端与 AI、部署）、张鑫（前端与测试）、陈惟（数据与文档）

**一个 AI 原生的校园失物招领平台。** 发布后自动审核，自动比对寻物与招领，认领时用证据链核验；同时提供 AI 校园问答、拾光码、校园地图与 3D 大地图。

- 根入口（学校选择）：<https://shiguangli.work/>
- 清华站 THU：<https://shiguangli.work/thu/>　管理端：`/thu-admin`
- 北城站 BCU：<https://shiguangli.work/bcu/>　管理端：`/bcu-admin`
- 双站架构与隔离说明：[DUAL_CAMPUS.md](DUAL_CAMPUS.md)

> 本项目由北京城市学院学生团队开发，是校园公益作品。名称中的「清华」指演示内置的校园场景与地理知识库，与清华大学无隶属关系，不代表合作或授权，不用于商业用途。

---

## 1. 项目简介

校园里丢了东西，信息通常散落在微信群、朋友圈和表白墙：刷屏快、留存差，真正丢东西的人看不到；失物招领点下班后就没人值守。另一方面，人工审核、认领核对和失物匹配都需要持续的人力。

拾光里把「发布—审核—匹配—认领—通知」整条链路尽量交给 AI，同时把人放在最终决定的位置上：

- 用户发布后，AI 先判断是否属于校园失物、是否含违规联系方式，通过后自动上架；
- 新发布的寻物/招领会自动和全站另一侧比对，双方收到匹配通知；
- 认领时，AI 核验 Agent 调用工具、生成证据链，只给依据，不替用户做决定；
- 校园问答基于本地知识库，答案带引用；查不到就明确说不知道；
- 手机号默认打码，认领确认后才交换。

当前版本支持**清华 / 北城双校园站点**：入口选择学校，两个站点使用独立的后端、数据、知识库、管理密码和前端主题，互不影响；清华旧拾光码链接会自动转送到清华站。

---

## 2. 核心功能

### 用户端

- 发布寻物 / 招领启事：分类、地点、时间、图片、独有特征
- AI 自动审核：通过即上架，不通过给出原因并支持修改重提
- 相似物品自动匹配：寻物与招领双向比对，双方收到通知
- 认领申请与核对：招领帖填写只有失主知道的特征；寻物帖由捡到的人填写地点和时间
- 智能问答：基于校园知识库的 RAG 问答，带参考来源
- 拾光码：给水杯、充电器、钥匙等生成可扫码的二维码，捡到的人扫码留言
- 扫码记录联动：失主可从扫码记录直接进入对应通知详情；通知详情也可反向打开扫码记录页
- 寻物雷达 / 寻物侦探：根据地点、时间和场景给出寻找建议
- 通知中心、我的发布、账号登录（手机号 + 密码，注册与找回密码使用短信验证码）
- 人机验证：服务端生成拼图挑战，不依赖第三方验证码；短信频控独立生效
- 隐私保护：公开页手机号打码，认领通过后才交换完整号码
- 校园地图与 3D 大地图：清华 3D 校园地图、北城 3D 地图（独立前端资源）
- 首次使用导览：失物、公告、拾光码、寻物侦探、互助、初入指引、AI 审核逐步介绍

### 管理端

- 独立入口、独立页面、密码登录、令牌鉴权
- 内容审核：通过 / 下架 / 驳回并填写理由
- AI 判定展示：风险分、理由、模型结果、证据链；支持采纳或重新审核
- AI 配置：接口地址、模型、阈值、连通性测试；密钥不进入前端
- 公告管理：新建、发布、下线、编辑、删除
- 注册用户列表与发布统计

### 双校园

- 清华：`/thu/`、`/api/`、`/opt/lostfound`、`/thu-admin`
- 北城：`/bcu/`、`/bcu-api/`、`/opt/lostfound-bcu`、`/bcu-admin`
- 北城前端使用 `bcu:` 作为本地存储前缀，避免和清华站点共用浏览器数据
- 北城知识库与清华知识库完全独立；两边管理员密码也独立
- 3D 地图：清华 `web/assets/campus-3d-v1/`；北城 `web/assets/beicheng-3d-v12/`

---

## 3. AI 技术方案

AI 不是页面上的一个聊天窗口，而是落在审核、核验、匹配、问答、整理、安全等环节里的默认判断层；所有 AI 输出都保留人的否决权。

| 能力 | 实现 | 作用 |
|---|---|---|
| 内容审核 | DeepSeek + 多层审核、风险分、规则兜底 | 判断是否属于校园失物、是否违规，拦截规避写法 |
| 词义规范化 | NFKC、去空格/符号、拼音/首字母、生僻字/谐音变体 | 识别拆字、空格、拼音和网络变体；只作召回/模型参考 |
| 可选联网复核 | DeepSeek API `deepseek_web_search` | 发布审核全量联网；举报全量联网；聊天仍只在有风险/混淆时联网；结果不直接展示 |
| 联网缓存/双模型 | 规范化文本缓存、主审+联网复核一致性 | 降低重复调用；结论不一致时发布进终审，聊天/举报先提醒 |
| 反规避治理 | 拼音、英文、谐音、拆字、跨行断句、图片文字 | 避免关键词过滤被轻易绕过 |
| 类型识别 | LLM 判断更像寻物还是招领 | 发布前提醒，减少填错类型 |
| 核验 Agent | 5 个工具、证据链、LLM 裁决、规则兜底 | 认领时只提供证据，帮助发布者判断 |
| RAG 知识库 | 本地 BM25 检索 + LLM 生成 + 引用来源 | 命中时带引用回答；未命中时受控通用向导兜底，无模型时明确拒答 |
| 多模态 | 视觉模型识别图片，生成物品特征 | 自动填充标题/分类/描述，参与审核 |
| AI 信息整理 | LLM 把口语整理成结构化字段 | 降低发布门槛 |
| 流式交互 | SSE：`/api/ask/stream`、`/api/agent/review/stream` | 答案、Agent 步骤逐步返回 |
| MCP Server | `mcp_server.py` | 查失物、查拾光码、校园地点建议 |
| AI 预算与安全 | AI 调用预算、限流、内容过滤、登录与权限校验 | 防止滥用，保证服务可控 |

AI 的关键设计原则：

1. **检索增强优先**：校园问答先检索本地知识库片段，再让模型基于片段回答并标注来源；知识库未命中时进入受限的通用校园向导（提示以学校最新公告为准，不冒充知识库来源），未配置模型时明确拒答。
2. **规则 + 模型双层**：高风险与边界内容由规则先行拦截，模型做语义判断；最终结果保留规则兜底。
3. **可解释**：审核结果、Agent 核验、校园问答都会展示依据/来源，不让用户面对一个黑盒结论。
4. **可关闭、可降级**：`AI_ENABLED=0` 可关闭 AI 审核；无视觉模型时图片理解自动降级；AI 接口异常时按安全策略处理，不会让高风险内容绕过审核。
5. **密钥只在服务端**：API 密钥通过环境变量配置，不进入前端、不进入公开仓库。

当前代码以 DeepSeek（OpenAI 兼容接口）作为主模型，可选 GLM-4V 做图片理解；`REPORT_AI_*` 是独立的举报/复核模型配置。具体选型与效果评估见提交的《技术文档》AI 技术方案章节。

---

## 4. 系统架构

```
                    ┌────────────────────────────────────┐
浏览器（手机 / PC）  │  根路径 / ：学校选择（landing.html）  │
      │             └──────────────┬─────────────────────┘
      │ HTTPS                      │
      ▼                            ▼
┌──────────────────── Nginx（HTTPS、静态资源、反代）────────────────────┐
│  /thu/  /web/assets/     → 清华前端     /api/     → 127.0.0.1:8000       │
│  /bcu/  /bcu-web/assets/ → 北城前端     /bcu-api/ → 127.0.0.1:8001       │
└──────────────────────────────────────────────────────────────────────────┘
              │                                      │
       ┌──────▼──────────────┐              ┌───────▼──────────────┐
       │ THU 服务  lostfound  │              │ BCU 服务 lostfound-bcu│
       │ /opt/lostfound       │              │ /opt/lostfound-bcu    │
       │ Python ThreadingHTTP │              │ Python ThreadingHTTP  │
       │ JSON 数据 + 清华知识库 │              │ JSON 数据 + 北城知识库 │
       └──────┬──────────────┘              └───────┬──────────────┘
              │                                     │
              ├─ /api/items                        ├─ /api/items
              ├─ /api/precheck /api/agent          ├─ /api/precheck /api/agent
              ├─ /api/ask /api/format              ├─ /api/ask /api/format
              ├─ /api/account /api/notices         ├─ /api/account /api/notices
              └─ /api/admin                        └─ /api/admin
                      │
                      ├─ DeepSeek：审核、Agent、RAG、整理
                      ├─ GLM-4V：图片理解（可选）
                      └─ 阿里云号码认证：短信登录/找回密码（可选）
```

- **前端**：Vue 3.5 + Vite 6，纯静态构建；清华构建在 `web/`，北城构建在 `web-bcu/`，各自打包用户端与独立管理端入口。
- **后端**：Python 3 标准库 `ThreadingHTTPServer`，单文件服务；数据使用 JSON 文件，方便校园低成本部署与迁移。
- **渲染**：用户端与 3D 地图相互独立；3D 地图是静态 Web 资源，支持旋转、缩放、地标查看。
- **部署**：Ubuntu + Nginx + systemd；两个后端进程、两个数据目录、两套管理员配置。
- **浏览器本地**：`localStorage` 保存登录令牌、站点设置、导览进度与接口缓存；北城用 `bcu:` 前缀隔离。

---

## 5. 目录结构

```
campus-lost-found/
├─ README.md                 # 本文件：项目、架构、运行、团队
├─ DUAL_CAMPUS.md            # 双校园站点与运行时隔离
├─ .env.example              # 环境变量模板（不含密钥）
├─ requirements.txt          # Python 依赖
├─ server.py                 # 后端服务与接口
├─ landing.html              # 学校选择页
├─ data/kb/                  # 清华校园知识库
├─ beicheng-3d/              # 北城 3D 地图源资源
├─ mcp_server.py             # MCP Server
├─ web/                      # 清华前端（Vue 3 + Vite）
│  ├─ index.html             # 用户端入口
│  ├─ admin.html             # 独立管理端入口
│  ├─ src/
│  │  ├─ App.vue             # 视图路由、导航栈、导览事件
│  │  ├─ api.js              # 接口、缓存与账号会话
│  │  ├─ views/              # 首页、失物、发布、问答、地图等
│  │  ├─ components/         # 组件（含 guide/ 首次导览）
│  │  ├─ styles/             # 紫色主题
│  │  └─ admin/              # 独立管理端
│  └─ dist/                  # 构建产物（不提交，部署时生成）
├─ web-bcu/                  # 北城前端（与 web 同构，主题/接口/文案不同）
├─ ai_*.py                   # AI 审核、预算等模块
├─ mcp_server.py
├─ moderation.py / chat_guard.py / image_guard.py
└─ private/                  # 运行时密钥与管理员文件（不提交）
```

`items.json`、`claims.json`、`accounts.json`、`admin.json`、`ai.json`、`.env` 等运行数据被 `.gitignore` 排除，不会进入公开仓库。

---

## 6. 本地运行

### 6.1 环境要求

- Python 3.10+（建议 3.11）
- Node.js 18+、pnpm（或 npm）
- 可选：一个可用的 DeepSeek API Key；没有 Key 时设 `AI_ENABLED=0` 仍可运行基础失物功能

### 6.2 安装依赖

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt

cd web
pnpm install
pnpm build
cd ..
```

若要构建北城前端：

```bash
cd web-bcu
pnpm install
pnpm build
cd ..
```

### 6.3 配置环境变量

```bash
cp .env.example .env
```

至少填写：

```env
DEEPSEEK_API_KEY=你的密钥
```

不配置 AI 时可以：

```env
AI_ENABLED=0
```

`.env` 已被 `.gitignore` 排除，不要提交到仓库。

### 6.4 启动（本地单站 / 清华站）

```bash
python server.py
```

打开：

- 用户端：<http://127.0.0.1:8000/>
- 管理端：<http://127.0.0.1:8000/admin>
- 接口健康检查：<http://127.0.0.1:8000/api/ping>

首次启动会在运行目录生成管理员密码文件（见 `管理员密码.txt` / `private/`）；本地管理端使用 `/admin`，生产环境对应 `/thu-admin`。

### 6.5 双校园本地/生产

生产环境由 Nginx 同时提供两个前端、代理两个后端：

- 清华服务：`/opt/lostfound`，端口 `8000`，systemd `lostfound`
- 北城服务：`/opt/lostfound-bcu`，端口 `8001`，systemd `lostfound-bcu`
- Nginx：`/thu/`、`/bcu/`、`/web/assets/`、`/bcu-web/assets/`、`/api/`、`/bcu-api/`
- 公共位置配置：`/etc/nginx/snippets/shiguangli-locations.conf`
- 北城环境额外设置 `SG_PORT=8001`、`PUBLIC_BASE_URL=https://shiguangli.work/bcu`、`SG_STARTUP_SKIP=1`

完整目录、数据隔离、旧链接兼容与部署注意事项见 [DUAL_CAMPUS.md](DUAL_CAMPUS.md)。

本地开发北城前端时，使用 `web-bcu/` 构建；如需联调双站，按生产结构启动第二份后端，并让前端请求 `/bcu-api` 指向 8001 端口。

---

## 7. 环境变量

| 变量 | 必填 | 说明 |
|---|---|---|
| `DEEPSEEK_API_KEY` | 建议 | 主大模型密钥，只放服务端 |
| `DEEPSEEK_BASE_URL` | 否 | 默认 `https://api.deepseek.com` |
| `DEEPSEEK_MODEL` | 否 | 默认 `deepseek-chat` |
| `AI_ENABLED` | 否 | `1` 开启，`0` 关闭 AI 审核 |
| `VISION_PROVIDER` | 否 | 视觉服务商，当前支持 `zhipu` |
| `VISION_API_KEY` | 否 | 图片理解密钥 |
| `VISION_BASE_URL` | 否 | 视觉接口地址 |
| `VISION_MODEL` | 否 | 例如 `glm-4v-flash` |
| `REPORT_AI_API_KEY` | 否 | 举报/复核使用的独立模型密钥 |
| `REPORT_AI_BASE_URL` | 否 | 举报/复核模型地址 |
| `REPORT_AI_MODEL` | 否 | 举报/复核模型名 |
| `MODERATION_WEB_SEARCH` | 否 | 设为 `1` 开启服务端联网复核；范围由 ITEMS/REPORTS 控制 |
| `MODERATION_WEB_SEARCH_MODEL` | 否 | 联网复核模型，默认 `deepseek-flash` |
| `MODERATION_WEB_SEARCH_ITEMS` | 否 | 发布审核联网范围：`all`（每条发布；当前）或 `uncertain` |
| `MODERATION_WEB_SEARCH_REPORTS` | 否 | 举报审核联网范围：`all`（当前）或 `uncertain` |
| `MODERATION_WEB_CACHE_TTL` | 否 | 联网结果缓存秒数，默认 7 天 |
| 测试集 | — | `tests/moderation_cases.json`（30 条）和 `tests/run_moderation_eval.py` |
| `SG_PORT` | 否 | 服务监听端口，默认 `8000`；北城用 `8001` |
| `PUBLIC_BASE_URL` | 否 | 公网地址，北城为 `https://shiguangli.work/bcu` |
| `SG_STARTUP_SKIP` | 否 | 北城生产设为 `1`，跳过启动时不需要的任务 |
| `APP_SECRET` | 否 | 应用密码/签名用途（不要使用默认值） |
| `DATA_DIR` | 否 | 运行数据目录，默认项目当前目录 |
| `ALIYUN_DYPNS_ACCESS_KEY_ID` | 否 | 阿里云号码认证 AccessKey ID，用于登录短信 |
| `ALIYUN_DYPNS_ACCESS_KEY_SECRET` | 否 | 阿里云号码认证 AccessKey Secret |
| `ALIYUN_DYPNS_SIGN_NAME` | 否 | 短信签名 |
| `ALIYUN_DYPNS_TEMPLATE_LOGIN` | 否 | 登录短信模板 |
| `ALIYUN_DYPNS_TEMPLATE_RESET` | 否 | 找回密码短信模板 |

> 仓库中不包含任何真实密钥；`.env`、`admin.json`、`accounts.json`、`items.json` 等均不进入 Git。

---

## 8. 安全与隐私

- 所有敏感配置只放在服务端 `.env` 或 `private/`，不进入前端打包、不进入 Git 历史；
- 管理员使用独立密码登录，接口令牌鉴权；审核、配置、公告等接口需要管理员权限；
- 用户手机号在公开页打码，认领确认后才交换；管理员接口返回的手机号按权限控制；
- 账号密码使用加盐哈希，不保存明文；
- 登录/短信有频率限制与人机验证；AI 接口有预算与限流；
- 内容审核与 Agent 结果可解释、可人工复核，规则兜底；
- 演示数据为测试数据，不含真实用户隐私。

---

## 9. 测试与验证

当前版本已经通过以下测试（开发记录与提交材料中保留）：

- 接口与主链路：列表、发布、AI 预检、审核、认领、通知、账号登录、管理端审核；
- 双站隔离：清华与北城数据、管理员、知识库独立；同一账号在两个站点分别验证；
- 浏览器端：桌面与手机尺寸下的首页、失物列表、发布、智能问答、地图、首次导览；
- 首次导览：第 8 步在「初入校园」页高亮智能问答，第 9 步下移到地图与 3D 地图卡片，第 10 步 AI 审核，完整 11 步；
- 列表返回：滚动到指定位置后进入发布页再返回，滚动位置不闪回顶部；
- 3D 地图：清华、北城地图入口与返回链接；北城旧版本地图入口兼容跳转。

提交版技术文档中保留了离线评测、影子测试和线上回归的测试口径。

---

## 10. 在线演示与评审

- 在线演示：<https://shiguangli.work/>
- 评审用户账号（两校通用）：`13900002222` / `shiguang2026`
- 管理端：`/thu-admin`、`/bcu-admin`（评审密码见提交平台说明）
- 说明：评审账号仅用于功能体验；在线数据为测试数据。

> 若评审期间需要重置测试账号数据或临时调整 AI 开关，请联系团队负责人。

---

## 11. 团队信息

- 学校：北京城市学院　信息学部
- 组别：2026 第九届传智杯全国大学生数智创新与 AI 应用大赛 · AI WEB 网页开发挑战赛 · B 组
- 团队成员：
  - 周冠晨：后端与 AI、部署
  - 张鑫：前端与测试
  - 陈惟：数据与文档
- 作品性质：学生校园公益项目，非商业用途。

---

## 12. 提交材料说明

- **代码仓库**：本仓库（公开）；保留完整 Git 提交历史，体现开发过程。
- **环境配置**：`.env.example` + `requirements.txt` + 本 README；密钥不入库。
- **演示视频**：MP4，1080p，5–8 分钟；包含项目介绍、核心功能演示与 AI 技术亮点。
- **技术文档**：PDF，24 页；包含项目概述、需求分析、系统架构、AI 技术方案、核心功能、测试部署、总结与创新点。
- **在线演示**：<https://shiguangli.work/>；评审账号见上文。

> 演示视频与技术文档为独立提交文件；如需与最新双校园前端对应的补充说明，请同时查看 [DUAL_CAMPUS.md](DUAL_CAMPUS.md)。

