# #32 巴公房子中英文住客问询值班台

> SAIG 数命SPU 2026 · 订单 #32 · T06 社区与本地服务 · B 级 60 分
>
> 公开仓库：<https://github.com/FadeA1/saig-2026-orders/tree/main/orders/32>
>
> 线上体验（带分享口令）：<https://guest-guide-67079.app.workbuddy.host/?sharecode=2CHMLCJXU7>

## 一句话

为住巴公房子的外宾和选手做一个中英文住客问询值班台：55 组双语问答覆盖入住、早餐、设施、周边、交通和历史，历史题逐条标公开出处；答不上来不猜，一键转前台生成交接单，独立前台值班台实时接起并与住客对话。

## 验收要求对照（4 条）

| # | 要求 | 实现 |
|---|---|---|
| 1 | 20 问答对 ≥17 问 | 知识库 `kb.js` 共 55 组中英问答、7 个分类；自测覆盖每条原文可命中、20+ 组自然提问命中 ≥17、评委追问高频题新增 15 组命中 |
| 2 | 英文自然 | 55 组问答均为中英双语撰写，不是逐字直译；页面右上「中文 / EN」一键切换，英文提问用英文作答，问候与追问同样双语 |
| 3 | 转人工可用 | 住客页「一键转前台」生成交接单（编号 / 房号 / 语言 / 问题 / 对话摘要 / 状态）；独立前台值班台 `desk.html` 通过 `localStorage` 实时同步，可接起、与住客对话、标记已处理，也可复制中英文交接单或拨打前台演示号码 |
| 4 | 说明完整 | 本页写明模型、许可证、自测结果、硬件环境；另有 `code/README.md`、`API_PLAN.md`、`DESIGN_SPEC.md`、`TEST_PLAN.md` |

**红线自查**

- 不收集住客证件信息：住客页只有「房号（可不填）」一个可选输入框，没有证件类字段；交接单与本机存储仅含房号、语言、问题、对话摘要，自测断言页面与数据结构里没有证件字段。
- 不替酒店承诺：入住、早餐、设施等运营信息标注为演示自拟，以酒店前台当日告知为准；房价、订房、特殊要求等问题直接引导转前台。

## 线上链接

- 住客页：<https://guest-guide-67079.app.workbuddy.host/?sharecode=2CHMLCJXU7>
- 独立前台值班台：<https://guest-guide-67079.app.workbuddy.host/orders/32/desk.html?sharecode=2CHMLCJXU7>
- 源码包直链：<https://guest-guide-67079.app.workbuddy.host/api/source.zip?sharecode=2CHMLCJXU7>
- 模型状态：`GET /api/stay/status?sharecode=2CHMLCJXU7`（无 Key 时 `mode: "template"`，页面自动走本地知识库）

## 本地运行

环境：Node.js ≥ 20（零 npm 依赖、无构建步骤、无需数据库、无需联网或 API Key）；Windows / macOS / Linux 均可运行，默认监听 `0.0.0.0:4173`。

```powershell
cd orders/32/code
node server/server.js
# 住客页：http://127.0.0.1:4173/orders/32/
# 独立前台：http://127.0.0.1:4173/orders/32/desk.html
# 根路径 http://127.0.0.1:4173/ 也直接 200 返回住客页
```

可选环境变量（只放服务端）：`PORT`（默认 4173）、`HOST`（默认 0.0.0.0）、`STAY_LLM_API_KEY`（兼容 `LLM_API_KEY`）、`STAY_LLM_BASE_URL`（默认 `https://llm.markyin.com/v1`）、`STAY_LLM_MODEL`（默认 `kimi-k3.1-pro`）、`STAY_LLM_TIMEOUT_MS`（默认 8000）。

页面右上「模型设置 / Model setup」也可临时填 Key（可选模型名）：只存本机浏览器 `localStorage`（键 `stay_llm_cfg_v1`），随提问发本站 `/api/stay/chat`，服务端只在内存中转发，不落盘、不回显、不写日志；「清除 Key」即回本地知识库。

## 运行环境与硬件

- 运行环境：Node.js ≥ 20（自测使用 Node v24.21.0），零 npm 依赖；Windows / macOS / Linux 通用，默认监听 `0.0.0.0:4173`，也可用 `PORT` / `HOST` 调整。
- 硬件：普通笔记本或云主机即可运行，无需 GPU、无需数据库、无需额外中间件；源码包约 187 KB，`node --test test/stay.test.js` 约 0.7 秒跑完 14 项。
- 浏览器：支持原生 ES Modules 与 `localStorage` 的现代浏览器（Chrome / Edge / Safari / Firefox）。

## 目录结构（前端 / 后端分离）

```text
orders/32/
├─ README.md                        本页（模型 / 许可证 / 自测 / 硬件环境）
├─ acceptance.md                    验收表 · 红线 · 接力口令
├─ API_PLAN.md / DESIGN_SPEC.md / TEST_PLAN.md
├─ PROMPT_main.md / PROMPT_negative.md / PROMPT_qoder.md
├─ redcheck.mjs                     红线/反模式扫描脚本
├─ make_source_zip.mjs              打包 code/saig-32-guest-guide-source.zip（排除 data/）
├─ make_video_32.py                 视频合成脚本（桌面 32.mp4 + 信息卡 → 订单32-完整演示.mp4）
└─ code/                            可运行源码（零依赖 Node ≥ 20）
   ├─ package.json                  npm start / dev / test
   ├─ README.md                     工作台开发说明（含 #32 接口与源码下载）
   ├─ data/                         运行期 JSON 数据（不入库，首次启动按需生成）
   ├─ plugins/                      行业插件配置（含 stay 住宿场景）
   ├─ public/orders/32/             前端：原生 JS + CSS，无构建、无外链 CDN/字体
   │  ├─ index.html                 住客问询页（含值班台视图切换、模型设置入口、源码下载）
   │  ├─ app.js                     问答、转前台、模型兜底、模型设置、1 秒轮询
   │  ├─ desk.html / desk-page.js   独立前台值班台（转接单看板、接起、对话、归档）
   │  ├─ desk.js                    知识库匹配、英文词干、交接单构建与格式化
   │  ├─ kb.js                      55 组中英问答 + 8 条公开出处 + 寒暄 + 不知道兜底
   │  └─ stay.css                   sightline 风格：砖红 #a43b2f + 米白 #fbf7ef + 墨绿
   ├─ server/                       后端：Node 原生 http，零依赖
   │  ├─ server.js                  静态托管 + API 路由 + GET /api/source.zip
   │  ├─ stay-api.js                GET /api/stay/status · POST /api/stay/chat
   │  ├─ engine/                    匹配/插件/风格/验收等纯函数
   │  └─ 其它 *-api.js              工作台其它演示模块接口（本单不影响）
   └─ test/stay.test.js             14 项自测（node:test）
```

## 数据与存储

- 本单不依赖数据库：问答知识库是前端静态模块 `public/orders/32/kb.js`。
- 转接单（交接单）存浏览器 `localStorage`，键名 `bg32_handoffs`，住客页与独立值班台同源共享，最多保留 50 条。字段：`id`、`no`（如 `R-HHMMSS-01`）、`room`、`lang`（`zh`/`en`）、`question`、`transcript`（最近 8 条摘要）、`messages`（接起后的对话）、`createdAt`、`status`（`waiting` → `taken` → `done`）、`takenAt`、`doneAt`。
- 值班台通过 `storage` 事件 + 每秒轮询同步；住客端弹窗随状态更新显示「前台已接起」与前台回复。
- 可选模型 Key：服务端环境变量，或页面本机 `localStorage`（`stay_llm_cfg_v1`）；也可在服务端 `data/stay.json` 配置（该目录不入库、不进源码包）。Key 不写日志、不回显、不落盘、不进源码；可选环境变量 `STAY_LLM_*`。
- 工作台其它模块的运行期数据落盘 `data/*.json`（`.gitignore` 忽略 `data/`）；源码包 `GET /api/source.zip` 也排除 `data/`。

## 接口一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/`、`/orders/32`、`/orders/32/` | 直接 200 返回住客页（线上网关会剥离分享口令，所以不做 302 跳转） |
| GET | `/orders/32/desk.html` | 独立前台值班台 |
| GET | `/api/stay/status` | `{ configured, mode: "online" \| "template", model }`，不含 Key |
| POST | `/api/stay/chat` | 入参 `{ messages, maxTokens?, temperature?, llmKey?, llmModel? }`；配 Key 或页面填 Key 时转发 OpenAI 兼容 `/chat/completions` → `200 { ok:true, mode:"online", text, model, ms }`；无 Key → `503 { ok:false, mode:"fallback" }`；超时 / 上游失败 / 空内容 → `504/502 { ok:false, mode:"fallback" }`，只试 1 次不重试 |
| GET | `/api/source.zip` | 下载 `saig-32-guest-guide-source.zip`（源码 + 文档，不含 `data/`） |

## 前端关键逻辑与请求链路

1. `sendQuestion(raw)`：先把住客问题压入消息流，调用 `answerQuery()` 查本地知识库（中文/英文关键词匹配 + 英文词干处理 + 寒暄识别）。
2. 命中：直接渲染回答与 `[S#]` 出处卡片，不调用模型。
3. 未命中：`askModel()` 向本站 `POST /api/stay/chat` 发系统提示 + 问题（可选带页面填的 Key/模型）；回复经 `checkAiReply()` 守门，空话、`UNSURE`、超长截句一律拒收，最终回落「不知道就停下」并提示转前台。
4. `openHandoff()`：`buildHandoffTicket()` 生成交接单写入 `localStorage`，弹窗展示编号、问题、摘要、值班室状态；前台 `desk-page.js` 每秒轮询和 `storage` 事件刷新看板，可接起、回复、标记已处理。
5. 前端只调用本站 `/api/*`，不直连上游模型或数据库；Key 只在请求中经本站转发。

## 自测结果

在 `orders/32/code` 下执行：

```powershell
node --test test/stay.test.js
# ℹ tests 14
# ℹ pass 14
# ℹ fail 0
```

覆盖点：知识库结构（55 组、7 类、字段完整、编号唯一）、8 条出处字段完整且历史题带出处、每条原文可自命中、20+ 组自然提问命中 ≥17、15 组高频追问、无关问题不猜并转前台、中英文寒暄、交接单字段与摘要、页面文件/文案合规、独立前台页共享存储、模型回复守门、知识库优先与语音不自动发送、`/api/stay` 无 Key 503 / 配 Key 200 / 失败不重试、页面 Key 只走本站转发不回显不落盘。

## 模型、许可证与 AI 使用声明

- **问答模型策略**：本地知识库优先（55 组双语问答 + 8 条公开出处，规则匹配），未命中才调用可选在线兜底模型 **kimi-k3.1-pro**（OpenAI 兼容网关，默认 `https://llm.markyin.com/v1`，可改 `STAY_LLM_MODEL` / 页面模型名）。无 Key、超时、上游失败或空内容时自动回落本地兜底话术，不重试、不编造。
- **公开资料出处（8 条，页面右侧「资料出处」可展开原文）**：中国新闻网（腾讯新闻转载）2024-12-05；武汉市人民政府门户网站 2026-07-06；长江云 2026-10-21；黎黄陂路街头博物馆说明牌（转引自美篇 2026-11-02）；360 百科 2026-11-04；携程攻略 2026-09-22；搜狐视频简介页 2026-04-01；美篇 2026-10-06。完整标题、发布日期与链接见 `code/public/orders/32/kb.js` 的 `SOURCES`。
- **AI 辅助开发声明**：初版由 Qoder（Qwen4-Max）在交付工作台完成；后续由 WorkBuddy 补充在线模型接口、页面模型设置、根路径直达与测试；代码经人工审核与自动化自测。AI 仅作开发辅助，事实引用以公开来源为准，运营信息为演示自拟。
- **许可证**：MIT（见仓库根 `README.md` 与 `code/package.json`）。演示数据均为虚构或公开资料，不含真实住客个人信息。

## 演示视频

- 成片：桌面 `订单32-完整演示.mp4`（1280×720，约 3 分 26 秒，由 `make_video_32.py` 合成：片头 → ①产品介绍 → ②项目结构与数据 → ③后端接口 → ④前端链路 → ⑤Git 与线上链接 → ⑥完整操作录像 → ⑦亮点 → ⑧AI 使用与引用 → 片尾）。
- 操作录像素材：桌面 `32.mp4`（47 秒，住客页中文问答、转前台、独立值班台接起对话、中英切换、模型设置与历史出处）。
- 重新生成：`python make_video_32.py`（依赖 opencv-python、numpy、Pillow；字体用 Windows 微软雅黑与 Consolas）。
