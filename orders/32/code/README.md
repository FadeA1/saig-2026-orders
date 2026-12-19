# SAIG 接单交付工作台 · #32 住客助手源码包

数命 SPU 国际 AI 大赛 · 订单 #32「巴公房子中英文住客问询值班台」的独立可运行源码。
零依赖 Node 服务（Node ≥ 20），原生前端（无构建、无外链 CDN/字体），不需要数据库与 npm install。

## 快速开始

```powershell
cd orders/32/code
node server/server.js
# 住客页：http://127.0.0.1:4173/orders/32/
# 独立前台值班台：http://127.0.0.1:4173/orders/32/desk.html
# 根路径 http://127.0.0.1:4173/ 也直接 200 返回住客页
```

- 默认监听 `0.0.0.0:4173`，可用环境变量 `PORT` / `HOST` 调整。
- 页面右上「中文 / EN」切换语言；「模型设置 / Model setup」可临时填在线模型 Key（只存本机浏览器 localStorage，经本站 `/api/stay/chat` 内存转发，不落盘、不回显、不写日志）。
- 页面底部「源码下载」经 `GET /api/source.zip` 返回 `saig-32-guest-guide-source.zip`（不含 `data/`）。
- 自测：`node --test test/stay.test.js` → 14 / 14 通过。

## #32 功能与文件

- `public/orders/32/index.html` + `app.js`：住客问询页（55 组中英问答、8 条公开出处、常问快捷键、语音输入填框不自动发送、一键转前台、内置值班台视图）。
- `public/orders/32/desk.html` + `desk-page.js`：独立前台值班台（转接单看板、接起 / 回复 / 标记已处理 / 清空、提示音；与住客页共用 `localStorage` 键 `bg32_handoffs`，`storage` 事件 + 1 秒轮询同步）。
- `public/orders/32/desk.js` + `kb.js`：纯函数匹配（关键词 + 英文词干 + 寒暄）、交接单构建与格式化、知识库与出处。
- `public/orders/32/stay.css`：sightline 风格（砖红 #a43b2f + 米白 #fbf7ef + 墨绿，无紫色/毛玻璃/外链字体）。
- `server/server.js`：HTTP 服务、静态托管、API 路由、`GET /api/source.zip`；根路径 `/` 与 `/orders/32` 直接 200 返回住客页（线上分享口令在 302 中会丢，因此不跳转）。
- `server/stay-api.js`：`GET /api/stay/status` 与 `POST /api/stay/chat`（可选在线模型，OpenAI 兼容 `/chat/completions`）。
- `server/engine/`、`server/*-api.js`、`plugins/`：交付工作台其它模块与插件配置（本单主流程不依赖）。
- `test/stay.test.js`：14 项自测（知识库结构/出处/命中率/追问/寒暄/转交接单/页面/独立前台/模型守门/接口无 Key 503·配 Key 200·失败不重试/页面 Key 不回显）。

## #32 住客助手：接入接口与源码下载

- 页面：`/orders/32/`（前台值班台 `/orders/32/desk.html`）
- 在线模型接入（可选增强，OpenAI 兼容 `/chat/completions`，无 Key 自动回落本地知识库）：
  - `GET /api/stay/status` → `{ configured, mode: "online" | "template", model }`
  - `POST /api/stay/chat` → 入参 `{ messages, maxTokens?, temperature?, llmKey?, llmModel? }` → 成功 `{ ok: true, mode: "online", text, model, ms }`；未配 Key 且页面未填返回 `503 { ok: false, mode: "fallback" }`；上游失败/超时返回 `502/504 { ok: false, mode: "fallback" }`，只试 1 次不重试
  - 环境变量（只放服务端）：`STAY_LLM_API_KEY`（兼容 `LLM_API_KEY`）、`STAY_LLM_BASE_URL`、`STAY_LLM_MODEL`、`STAY_LLM_TIMEOUT_MS`；Key 不写入任何文件、不回传前端、不进日志
  - **页面直接填 Key**：住客页右上「模型设置 / Model setup」→ 粘贴 Key（可选模型名）→ 保存；Key 只存本机浏览器 localStorage（`stay_llm_cfg_v1`），提问时随请求发 `/api/stay/chat`，服务端只在内存用它转发上游，不落盘、不回显、不写日志；「清除 Key」即回本地知识库
- 源码包：`GET /api/source.zip`（页面底部「源码下载」）→ `saig-32-guest-guide-source.zip`（不含 `data/`）；重新打包运行 `node orders/32/make_source_zip.mjs`
- 自测：`node --test test/stay.test.js` → 14/14（含接口无 Key 503 / 配 Key 200 / 429 不重试 / 页面填 Key 只转发不回显不落盘）

## 说明

- 模型、许可证（MIT）、AI 辅助开发声明、硬件环境与验收对照见上级目录 `../README.md`。
- 运行期数据目录 `data/` 不入库；转接单存浏览器 `localStorage`，知识库为静态文件。
