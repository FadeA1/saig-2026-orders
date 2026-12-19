# SAIG 2026 · 参赛交付仓库（比赛专用 · public）

> **仓库地址**：https://github.com/FadeA1/saig-2026-orders （Public）
>
> 本仓库为 **SAIG 比赛专用**，公开可访问；用于提交赛题编号 `#24 文化活动策划和报名助手` 及其它已完成订单的完整源码、文档、测试与截图。
> 对应提交视频第 4 段（Git 与 GitHub）：本地 `git log` 的最新 commit 即本仓库 `main` 分支的最新 commit。

## 一、在线体验（分享链接，点开即用）

| 单 | 题目 | 线上链接 | 本地部署 |
|---|---|---|---|
| **#24** | **文化活动策划和报名助手**（本次提交视频演示单） | https://culture-event.app.workbuddy.host/?sharecode=GY3HT4EB2S | 本地 Node，见下 |
| #23 | 江岸老街故事讲解智能体 | https://oldstreet-story.app.workbuddy.host/?sharecode=4AUOOXEPEZ | 本地 Node |
| #22 | 老街文创图案设计助手 | https://oldstreet-print.app.workbuddy.host/?sharecode=W3CWA6DVMO | 本地 Node |
| #21 | 老顾客复购助手 | https://repeat-customer.app.workbuddy.host/?sharecode=CGRTJEKQ6D | 本地 Node |
| #20 | 鱼籽炸酱面门店海报和图文 | https://shop-poster-46812.app.workbuddy.host/?sharecode=LK53AY7A7O | 本地 Node |
| #19 | 外卖评价回复助手 | https://review-reply-05944.app.workbuddy.host/?sharecode=KPM3DHH5H5 | 本地 Node |
| #18 | 店主语音记账和备料建议 | https://voice-ledger-31611.app.workbuddy.host/?sharecode=CBMO35SAT4 | 本地 Node |
| #17 | 扫码点单智能体 | https://noodle-order-93638.app.workbuddy.host/?sharecode=IFBYX6HQDM | 本地 Node |
| #16 | 豚豚性格和“豚豚日记” | https://tuntu-diary.app.workbuddy.host/?sharecode=VPH26KSL5O | 本地 Node |
| #15 | 需求匹配：派给最合适的几个豚豚 | https://tuntu-match.app.workbuddy.host/?sharecode=V63F6S5LBQ | 本地 Node |
| #14 | 互评与信用规则 | https://tuntu-credit.app.workbuddy.host/?sharecode=L7EQXY53JY | 本地 Node |
| #13 | 互助单担保结算（沙盒） | https://tuntu-escrow.app.workbuddy.host/?sharecode=J7A5IHB744 | 本地 Node |
| #12 | 主人授权和隐私边界 | https://tuntu-privacy.app.workbuddy.host/?sharecode=P5DVZ4MAQ3 | 本地 Node |
| #11 | 豚豚帮我找人带饭：A2A 互助单全流程 | https://tuntu-errand.app.workbuddy.host/?sharecode=5AJ7ENLJ3Y | 本地 Node |
| #01–#10 | 公共安全视觉线（本地离线部署，不联外网） | —（本地） | 本地离线 |

> 线上链接均带分享口令（`?sharecode=...`），无口令访问返回 403 属正常保护。
>
> **源码包外网直链（随时可下载，zip，解压即用）**：https://culture-event.app.workbuddy.host/api/source.zip?sharecode=GY3HT4EB2S （约 82 KB，含 code / docs / README / acceptance / selftest / 拆包提示词；页面页脚「下载源码包」按钮同一入口）

## 二、本次提交演示单：#24 文化活动策划和报名助手

- 赛题：T04 文化创意与内容 · 等级 B · 60 分 · 发单方「江岸区墨以文化」
- 一句话：输入活动主题 → 出一份能照着执行的策划案（时间 / 地点 / 人员 / 物料 / 预算）+ 宣传文案 + 1080×1350 海报；报名表只收称呼 / 联系方式 / 场次三项，现场报名名单立刻出现并自动生成确认提醒，可发活动前提醒与 `.ics` 日历；活动后一键出一页小结。
- 红线：**报名信息只用于本活动**（只收三项、用途声明固定、全响应脱敏、无二次推送入口、不接第三方）。
- 技术：零依赖 Node（≥18），无 npm 包、无框架、无外链 CDN / 字体 / 图片；数据存单文件 JSON。

### 目录结构（frontend / backend 分开）

```text
orders/24/code/
├── frontend/                  前端（原生 JS + CSS 单文件，无构建步骤）
│   ├── index.html             playbill 节目单风格页面（所有交互都在这里）
│   ├── package.json           前端包描述
│   └── saig-24-culture-event-source.zip   源码包（页面页脚可一键下载）
├── backend/                   后端（零依赖 Node HTTP 服务）
│   ├── server.mjs             11 条 API 路由（含 GET /api/source.zip 源码包下载）+ 静态托管 frontend/ + 单文件 JSON 数据读写
│   ├── lib/planner.mjs        纯函数：策划案五项 / 海报 SVG / 报名校验 / ics / 脱敏 CSV / 一页小结
│   ├── lib/kit.mjs            共享 HTTP 小框架（路由分发、写请求串行化、/api/health、/api/state、/api/reset）
│   ├── test/acceptance.test.mjs  验收测试（node --test，11 条）
│   └── package.json           后端包描述
├── data/                      数据库（单文件 JSON）
│   ├── db.json                运行时数据（首次启动由 seed 自动生成；不入库）
│   └── run.json               演示数据快照（4 条报名 / 5 条提醒 / 1 条小结）
└── package.json               根脚本：npm start = node backend/server.mjs；npm test
```

**数据流**：浏览器（frontend/index.html）→ `fetch('/api/...')` → backend/server.mjs 路由 → lib/planner.mjs 计算 → 写入 `data/db.json` → 返回 `{ok, ..., state}` → 前端整页重绘。
前端**不直连数据库**，也没有任何数据库凭据；`data/db.json` 只由后端进程读写（`DB_PATH` 可改路径）。

### 本地启动（真实命令与输出）

```bash
cd orders/24/code
node backend/server.mjs
# 输出：#24 活动策划 已启动： http://127.0.0.1:8787
# 浏览器打开 http://127.0.0.1:8787
```

- 可选环境变量：`PORT`（默认 8787）、`DB_PATH`（默认 `code/data/db.json`）、`LLM_API_KEY` / `LLM_MODEL`（不配即本地模板模式）。
- 自测：`npm test` → `# tests 11 / # pass 11 / # fail 0`（`node --test backend/test/acceptance.test.mjs`）。
- 数据复位：`POST /api/reset`（或删 `code/data/db.json` 重启）→ 回到 seed（3 条报名 / 3 条确认提醒）。

### 关键代码位置

| 位置 | 说明 |
|---|---|
| `orders/24/code/frontend/index.html` · `doSignup()` | 前端关键函数：取表单 → `api('/api/signup', {name, contact, session})` → 用返回的 `state` 整页重绘 → toast 显示「报名成功 r04 · 136****5678 · 确认提醒已生成」 |
| `orders/24/code/backend/server.mjs` · `'POST /api/signup'` | 后端路由：`checkSignup` 校验（格式 / 重复 409 / 单场满 409）→ 生成编号 `r04` → 写 `db.signups` → 生成 `confirm` 提醒写 `db.reminders` → `save(db)` → 返回脱敏 `row` |
| `orders/24/code/backend/lib/planner.mjs` | 纯函数：`buildPlan`（五项+预算）、`renderPoster`（SVG）、`auditPoster`、`maskContact`、`makeIcs`、`csvOf`、`buildSummary` |

### 说明文档与自测

- `orders/24/README.md`：四条验收对照、升级点、自测结果、硬件环境、现场 5 分钟、红线自查、FAQ
- `orders/24/docs/活动策划与报名说明.md`：三主题五项逐项表、预算明细、报名与提醒规则、接口一览
- `orders/24/acceptance.md`：验收用例 + 红线 + 接力口令
- `orders/24/selftest/run.log`：测试 / 红线扫描 / 版式扫描 / 线上冒烟 / 截图复检记录
- `orders/24/evidence/*.png`：9 张关键截图
- `orders/24/redcheck.mjs`：红线扫描（`node redcheck.mjs --strict` hits 0）

## 三、其它单（#01–#23 已完成，拆包 34/34）

- 每单 `orders/NN/`：`acceptance.md`、`PROMPT_main.md`、`PROMPT_negative.md`、`PROMPT_qoder.md`、`DESIGN_SPEC.md`、`API_PLAN.md`、`TEST_PLAN.md`、`redcheck.mjs`，以及 `code/`、`docs/`、`README.md`、`evidence/`、`selftest/`。
- 34 单总览见 `orders/00_总索引.md`，进度见 `orders/进度看板.md`，部署清单见 `orders/部署说明.md`。
- 每单风格 id 互不重复（如 #24 为 `playbill`），详见 `orders/00_总索引.md`。

## 四、许可证

MIT（各单 `code/package.json` 已声明）。数据均为虚构演示数据，不含真实个人信息。