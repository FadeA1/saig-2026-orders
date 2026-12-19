# #14 互评与信用规则 · API 接口说明（前后端分离版）

- 前端：`code/public/`（`index.html` + `styles.css` + `app.js` 三个独立静态文件，纯 `fetch('/api/*')`，无内联样式/逻辑）
- 后端：`code/server.mjs`（Node HTTP，零依赖；Node ≥ 22.5，内置 `node:sqlite`）
- 数据：SQLite 文件 `code/data/db.db`（`DB_PATH` 可改；旧 `db.json` 首次启动自动迁移，不删原文件）
- 跨源：所有 `/api/*` 响应带 `access-control-allow-origin: *`，并支持 `OPTIONS` 预检 —— 前端可独立部署到别的域名/端口。
- 统一响应：`{ ok: true, ...结果, state: <全量状态> }`；错误：`{ error: "中文说明" }` + 4xx/5xx。
- 写请求：`POST`，`content-type: application/json`；非法 JSON 返回 400。

## 1. 读

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | `{ok, title, port, mode}` |
| GET | `/api/state` | 全量状态：`students / lb / recent / fraud / formula / totalOrders / flaggedCount` + 升级字段 `sources / versions / storage / codeVersions / api` |
| GET | `/`、`/styles.css`、`/app.js` | 前端静态资源（壳 + 样式 + 逻辑分离） |

## 2. 原有业务接口（未改语义）

| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| POST | `/api/reset` | — | 回到种子数据（`seed()`，30 人 / 245 单） |
| POST | `/api/credit/calc` | `{sid}` | 单人信用分拆解（与榜单一致；不存在 400） |
| POST | `/api/rate` | `{orderId, stars:1..5, by:'payer'\|'helper', done?}` | 补评价，写库并重算 |
| POST | `/api/fraud/scan` | — | 重跑刷分识别（纯函数，不写库） |
| POST | `/api/llm/chat` | `{messages}` | 可选在线润色；无 Key 时 `{ok:false, mode:'template'}` |
| GET | 任何未注册的对外查询路径 | — | **统一 404**：不提供任何对外查询接口，也不提供下载 |

## 3. 升级新增接口

### 3.1 数据版本（SQLite `snapshots` 表，保留近 20 版）

| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| （自动） | 每次写库 | — | `save(db)` 全量替换后自动 `snapshot('自动 · 写入')` |
| POST | `/api/version/save` | `{label?}` | 手动留一版，返回 `{version: N}` |
| POST | `/api/version/get` | `{n}` | 只读查看 vN 全量数据（不存在 404） |
| POST | `/api/version/restore` | `{n}` | 回滚到 vN：**先自动存档当前状态**，再替换，再留一版「回滚到 vN」；返回 `{restored, newVersion}` |
| GET | `/api/state` → `versions` | — | `[{n, at, label, orders, students, doneOrders}]`（最新在前，≤20） |

### 3.2 源代码链接（SQLite `sources` 表）

| 方法 | 路径 | 入参 | 说明 |
|---|---|---|---|
| POST | `/api/source` | `{url, label?}` | 只接受 http/https 完整地址，≤500 字符，`label`≤80；重复 409，非法 400、空 400 |
| POST | `/api/source/remove` | `{id}` | 移除，不存在 404 |
| GET | `/api/state` → `sources` | — | `[{id, url, label, at}]` |

> 链接只存地址与说明，不抓取、不下载、不外发；不参与信用分计算。

### 3.3 存储与代码版本（只读）

`GET /api/state` 里的：

```json
"storage": { "ok": true, "engine": "node:sqlite", "file": "db.db",
             "tables": ["students","orders","sources","snapshots","meta"],
             "counts": {"students":30,"orders":245,"sources":0,"snapshots":1},
             "journalMode": "wal" },
"codeVersions": [ { "hash": "abcdef1234", "short": "abcdef1", "subject": "…" } ]
```

- `codeVersions` 来自 `git log`（只读展示；没有 git 环境时返回 `[]`，不报错）。
- 代码版本管理：`orders/14` 是独立 git 仓库，`.gitignore` 忽略 `code/data/`、`*.db` 等运行数据。

## 4. 表结构（`code/lib/db.mjs`）

```sql
students(id TEXT PK, seq INTEGER, data TEXT)   -- 30 位虚构同学
orders(id TEXT PK, seq INTEGER, data TEXT)     -- 245 条模拟订单
sources(id TEXT PK, seq INTEGER, data TEXT)    -- 源代码链接
snapshots(n INTEGER PK, at TEXT, label TEXT, data TEXT) -- 数据版本快照
meta(key TEXT PK, value TEXT)                  -- seed / createdAt / appliedSamples ...
```

## 5. 前端

- `public/index.html`：页面壳（默认 `data-theme="light"`、防闪烁内联脚本、`<link rel=stylesheet>`、module 引入 `app.js`）
- `public/styles.css`：`:root` 浅色变量 + `:root[data-theme="dark"]` 深色变量（同族派生，对比度均达标）
- `public/app.js`：全部界面逻辑；`fetch('/api/*')`；主题三态 `light → dark → auto`，`localStorage['saig14-theme']` 记忆 + `prefers-color-scheme` 监听。
- 升级面板：数据版本（留一版 / 查看 / 回滚）、源代码链接（上传 / 列表 / 移除）、存储引擎与代码版本信息。