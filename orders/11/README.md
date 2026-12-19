# 豚豚帮我找人带饭 · A2A 互助单全流程（#11）

一句话：「谁能帮我带份饭」→ 我的豚豚拆任务卡 → 发给附近同学的豚豚 → 对方按主人规则先筛再问主人 → 双方确认价格/时间/地点 → 送达 → 互评。写了一份可照着接的 JSON 消息协议。

- 线上链接：https://tuntu-errand.app.workbuddy.host/?sharecode=5AJ7ENLJ3Y （2026-12-19 05:13 发布，沙箱单端口，无 Key 默认模板模式）
- 本地启动：`cd code && node server.mjs` → http://127.0.0.1:8787 （零依赖 Node ≥18）
- 协议文档：`code/PROTOCOL.md`（也可运行后访问 `/api/protocol`）

## 一、用了什么模型

| 用途 | 模型 | 说明 |
|---|---|---|
| 豚豚对话（可选在线增强） | 网关 `qwen3.8-max` | 服务端环境变量 `LLM_API_KEY` 有值才启用；OpenAI 兼容 `/chat/completions` |
| 豚豚对话（默认） | 本地规则模板 | **无 Key 时默认模板模式，全流程可跑通、不联网**；在线调用失败自动回落模板并标 `mode:'fallback'`，不重试 |
| 任务卡解析 / 规则筛选 / 信用分 | 纯函数规则（`lib/agent.mjs`） | 不依赖模型，结果确定、可测 |

模型 Key 只从服务端 `process.env` 读取：`LLM_BASE_URL`（默认 `https://llm.markyin.com/v1`）、`LLM_API_KEY`、`LLM_MODEL`、`LLM_TIMEOUT_MS`。前端、日志、`data/db.json` 均不含 Key。

## 二、许可证

MIT License（`code/package.json` 的 `license: MIT`）。代码与界面为本项目原创；无第三方依赖、无外部字体 / 图片 / CDN 资源。所有同学姓名、楼栋、价格均为**虚构演示数据**。

## 三、自测结果

- 命令：`cd code && node --test`（`node:test`，零依赖）
- 用例文件：`code/test/acceptance.test.mjs`（覆盖 5 条验收：全流程 / 主人确认 / 协议字段 / 进度 / 说明与边界）
- 结果：**26 通过 / 26 条**（全过，见 `selftest/run.log`）
- 自测输出存档：`selftest/run.log`；红线扫描：`node redcheck.mjs --strict`（0 命中）
- 运行环境：Node v22.23.4，Windows 10/11 x64，纯 CPU

## 四、硬件环境

- 最低：任意能跑 Node ≥18 的机器；纯 CPU、内存 < 100 MB、无数据库、无 GPU 要求
- 端口：`process.env.PORT`（默认 8787），绑定 `0.0.0.0` 以适配线上托管
- 数据：`code/data/db.json`（首次启动自动生成；可用环境变量 `DB_PATH` 改路径）

## 五、怎么演（5 分钟，对应 5 条验收）

1. **全流程（35 分）**：首页输入「谁能帮我带份饭，一食堂的炸鸡饭，送到松风1栋，12:30 前，跑腿费 8 币」→ 中间出现 ≥3 个豚豚的回复 → 点「选它，进入确认」→ 逐条点同意 → 点「模拟送达」→ 打 5 星 → 顶部进度条走到「已互评」。或直接点右上角「一键演示整单」。
2. **主人确认（20 分）**：跑腿费非 0 时必出「付费确认」；选了要见面的豚豚（或话里说「见面给我」）会多出「见面确认」；不点完确认不会扣豚币、不会进入进行中；任意一项点「不同意」回到协商中。
3. **协议文档（20 分）**：打开 `code/PROTOCOL.md` 或访问 `/api/protocol`，6 种消息（task_card / offer / ask_owner / confirm / done / rate）都有字段表、示例 JSON、时序图；页面右侧「协商日志 · 消息格式」实时显示每条消息 JSON。
4. **对话自然 + 进度可见（15 分）**：左侧气泡里豚豚用自然口语说话；顶部 7 步状态条（等你说一句 → 发单中 → 协商中 → 待主人确认 → 进行中 → 已送达 → 已互评）随流程前进。
5. **说明完整（10 分）**：本文件四项齐全。

## 六、升级点

- 一键演示整单（自动走完并刷新进度条）
- 协议 JSON 实时预览（每条消息生成即可展开看 JSON）
- 互评后信用分即时刷新（4–5 星 +2，3 星 0，1–2 星 −6，区间 0–100）
- 在线模式：`LLM_API_KEY` 配好后，豚豚的报价话术由模型重写；无 Key / 失败自动回落模板
- 单笔上限 50 豚币前后端双拦（任务卡封顶 + 选人校验）

## 七、红线自查

- **不使用任何真实学生信息**：22 位同学全为虚构（`code/lib/seed.mjs`），仅姓名/楼栋/楼层/时段/性格，无学号、无手机号、无证件号；`redcheck.mjs` 扫 11 位手机号（0 命中）。
- **比赛中不接真实支付，用虚拟积分**：只有站内「豚币」记账（`balance` 仅在 `in_progress` 时在两位同学间转移，总额守恒）；不接任何真实资金渠道，页面与数据里没有任何卡号、扫码或第三方资金接口字段；`redcheck.mjs` 扫描（0 命中）。

## 八、文件一览

| 路径 | 说明 |
|---|---|
| `code/server.mjs` | HTTP 服务 + 全部接口（零依赖） |
| `code/lib/seed.mjs` | 22 位虚构同学 / 5 栋楼 / 豚币与信用初始值 |
| `code/lib/agent.mjs` | 任务卡解析、规则筛选、报价、确认问句、信用分 |
| `code/public/index.html` | 单文件前端（风格 peek：奶油白 + 豚豚粉 + 墨绿，三栏布局） |
| `code/PROTOCOL.md` | 消息格式协议（6 种消息 + 字段表 + 示例 + 时序） |
| `code/test/acceptance.test.mjs` | 验收测试（`node --test`） |
| `selftest/run.log` | 自测与红线扫描实际输出 |
| `evidence/01_main.png` `02_confirm.png` `03_inprogress.png` `04_rated.png` `05_mobile.png` | 五张关键截图（主界面 / 待确认三项 / 进行中 / 已互评 / 手机端） |
| `acceptance.md` … `redcheck.mjs` | 拆包产物（验收表、正反提示词、设计规格、API 方案、复检计划） |