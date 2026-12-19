# 互评与信用规则（#14）

同学之间互相帮忙带饭、代取快递，**谁靠谱不能靠感觉**。这一页把规则摊开：左边是一张 30 人的信用分账本矩阵（可排序、可筛选、点一行即拆解），右边是选中同学的三项分项与手算步骤，再往下是三种刷分方式的识别结果和公开规则全文。

- 线上链接：https://tuntu-credit.app.workbuddy.host/?sharecode=L7EQXY53JY （2026-12-19 06:14 发布，沙箱单端口，无 Key 默认模板模式）
- 本地启动：`cd code && node server.mjs` → http://127.0.0.1:8787 （零依赖 Node ≥22.5，内置 node:sqlite）
- API 文档：`docs/API_接口说明.md`（前后端分离、升级接口）
- 文档：`docs/信用规则说明.md`（一页规则）、`docs/刷分样本说明.md`（3 类样本与阈值）

## 一、用了什么模型

| 用途 | 模型 | 说明 |
|---|---|---|
| 履约率、信用分、刷分识别 | 本地规则（`code/lib/credit.mjs`） | 全部纯函数、确定性，可手算复算，不依赖模型 |
| 模拟订单生成 | 本地确定性种子（`code/lib/seed.mjs`，`SEED = 20261219`） | 30 位虚构同学 + 245 条订单；同一函数多次运行结果完全一致 |
| 评价理由润色（可选） | 网关 `qwen3.8-max` | 仅服务端环境变量 `LLM_API_KEY` 有值才启用；失败或超时立刻回落本地模板（`mode:'fallback'`），不重试；判定结果永远由本地规则算出 |
| 默认 | 模板模式 | 无 Key 全功能可用、不联网；页面右上角显示「本地规则」 |

Key 只从服务端 `process.env` 读取：`LLM_BASE_URL`（默认 `https://llm.markyin.com/v1`）、`LLM_API_KEY`、`LLM_MODEL`、`LLM_TIMEOUT_MS`。前端、日志、`data/db.db` 均不含 Key。

## 二、许可证

MIT License（`code/package.json` 的 `license: MIT`）。代码与界面原创；无第三方依赖、无外部字体 / 图片 / CDN 资源。30 位同学与全部订单均为虚构模拟数据（固定种子生成），不涉及真实学生的任何信息。

## 三、自测结果

- 命令：`cd code && node --test`（`node:test`，零依赖）
- 用例文件：`code/test/acceptance.test.mjs`（14 条，覆盖 4 条验收 + 红线 + 边界）+ `code/test/upgrade.test.mjs`（9 条：SQLite / 数据版本 / 源代码链接 / 前后端分离 / 明暗主题 / git）
- 结果：以 `selftest/run.log` 的实际输出为准（23/23 全过）
- 红线扫描：`node redcheck.mjs --strict` → 0 命中
- 运行环境：Node v24.21.0，Windows 11 x64，纯 CPU

## 四、硬件环境

- 最低：能跑 Node ≥22.5（内置 node:sqlite）的机器；纯 CPU、内存 < 100 MB、无 GPU 要求
- 端口：`process.env.PORT`（默认 8787），绑定 `0.0.0.0`
- 数据：`code/data/db.db`（SQLite，首次启动自动建表灌种子；`DB_PATH` 可改路径，传 `.json` 时落同名 `.db`，旧 JSON 自动迁移且不删原文件）

## 五、怎么演（对应 4 条验收）

1. **信用分计算和公开规则一致（35 分）**：左边账本按信用分倒序，点第一行「夏听澜」——右侧「信用分拆解 · 可手算」直接给出三行手算：`履约率 = 10 ÷ 11 = 0.909 → 60 × 0.909 = 54.5`、`好评率 = 21 ÷ 23 = 0.913 → 25 × (0.913 − 0.5) × 2 = 20.7`、`有效单数 = 11 − 0 = 11 → 15 × min(1, 11 ÷ 20) = 8.3`，合计 `54.5 + 20.7 + 8.3 = 83.5`。换任何人（如沈念白 66.8）都能逐项对上；页面底部「信用规则」展开就是公式全文。
2. **能识别 3 种刷分方式（30 分）**：看右下「刷分识别 · 3 种方式」——① 同两人互评：沈念白 ↔ 陈一诺 18 单里 16 单互给高分；② 低分报复：许嘉言 收到宋清和 2 星后 5 小时内回敬 1 星，共 3 次；③ 小号批量：顾南星 被 5 个「只下过 1 单」的新号（s21–s25）连续给 5 星。点右上角「重新识别刷分」会重跑一遍，数字不变（确定性规则）。
3. **界面清楚（15 分）**：一屏看完——账本、拆解、刷分、规则四块；选中行蓝底加左侧蓝条；姓名列钉在左边，横向滚动时名字不丢；每个分数后面都带分母（`10/11`、`21/23`）。
4. **说明完整（20 分）**：本文件四项齐全 + `docs/信用规则说明.md`（公式 + 手算 + 刷分处理）+ `docs/刷分样本说明.md`（3 类样本、阈值、命中结果）。

## 六、升级点

- 账本矩阵：点表头任意列排序（升/降序 ▲▼），输入框按姓名/编号筛选，固定排名不随筛选跳号
- 选中拆解：三项分项进度条 + 等宽公式 + 三行手算步骤 + 被标异常的单号列表
- 刷分识别卡：三种方式逐行给出人话理由（姓名而非编号），并列出判定依据前 6 条
- 补评价接口 `/api/rate`：可现场把某单的星改掉，立刻看到信用分与分项重算（可用来演示「收到差评分数下降」）
- 写请求串行化：并发请求不丢写；数据落盘 `code/data/db.db`（SQLite）
- 245 条模拟订单可复现生成器（固定种子）；`/api/reset` 一键回到初始状态

## 七、红线自查

- **信用分只在互助场景内使用，不对外提供**：全站只在互助账本页展示，页面没有下载入口、没有对外查询接口；服务端不注册任何公开查询或导出的接口（未知接口一律 404，测试 A4-2 逐条断言）；redcheck.mjs 扫描 0 命中。榜单与分数仅用于同学间互助场景，不用于其它任何用途。
- **虚拟数据**：30 位同学姓名为虚构，无手机号、无学号、无证件号字段（测试 A1-1 断言学生对象只有 `id / name / building / no` 四个字段）。

## 八、文件一览

| 路径 | 说明 |
|---|---|
| `code/server.mjs` | 零依赖 HTTP 服务：`/api/*` 接口 + 静态托管 `public/`，监听 `PORT` / `0.0.0.0` |
| `code/lib/db.mjs` | **SQLite 数据层**（node:sqlite）：students / orders / sources / snapshots / meta 五表、旧 JSON 自动迁移、快照 |
| `code/public/styles.css` | 独立样式（浅色 + `[data-theme=dark]` 深色变量） |
| `code/public/app.js` | 独立前端逻辑：主题、数据版本、源代码链接、视图 |
| `code/test/upgrade.test.mjs` | 9 条升级测试 |
| `docs/API_接口说明.md` | 前后端分离的 API 文档 |
| `code/lib/seed.mjs` | 30 位虚构同学 + 245 条模拟订单（3 类刷分样本），确定性种子 |
| `code/lib/credit.mjs` | 公开公式 `FORMULA`、刷分识别 `detectFraud`、单人拆解 `creditOf`、榜单 `leaderboard` |
| `code/lib/kit.mjs` | 共享 HTTP 小框架（kit 生成，零依赖） |
| `code/public/index.html` | 页面壳（ledger-room 风格：账本矩阵 + 拆解 + 刷分识别 + 规则 + 升级面板） |
| `code/test/acceptance.test.mjs` | 14 条验收测试（`node --test`） |
| `code/package.json` | `node server.mjs` / `node --test`，无依赖，MIT |
| `docs/信用规则说明.md` | 一页纸规则：公式、口径、手算示例、刷分处理、使用范围 |
| `docs/刷分样本说明.md` | 3 类刷分样本在数据里的位置、判定阈值、命中结果、为什么不会误报 |
| `selftest/run.log` | 自测真实输出（时间、通过数） |
| `evidence/01_main.png` `02_calc.png` `03_fraud.png` `04_rule.png` `05_mobile.png` | 五张关键截图（主界面 / 选中拆解 / 刷分识别 / 公开规则 / 手机端） |
## 九、升级棒（dsh，2026-12-19 11:10）

- **SQLite 数据库**：code/lib/db.mjs 用 Node 内置 
ode:sqlite（零 npm 依赖，Node ≥22.5）；五张表 students / orders / sources / snapshots / meta，WAL；旧 code/data/db.json 首次启动自动迁移、不删原文件；state.storage 自检通过。
- **前后端分离**：public/index.html 只是壳（<8KB，无内联 <style>、无内联业务脚本）；styles.css、pp.js 独立静态文件；所有数据走 /api/* JSON，带 ccess-control-allow-origin: * 与 OPTIONS 预检可跨源部署。
- **数据版本管理**：每次写库自动留版到 snapshots 表（保留近 20 版）；面板可「留一版 / 查看 / 回滚」，回滚前自动把当前状态存档；接口 /api/version/save|get|restore。
- **源代码链接上传**：POST /api/source（只收 http/https、去重 409、非法 400）→ 落 sources 表，重启不丢；列表可移除；只存链接与说明，不抓取、不外发。
- **明暗主题**：data-theme 两套变量（light 纸灰 / dark 暖炭同族派生），顶栏按钮 light → dark → auto 三态循环，localStorage['saig14-theme'] 记忆 + prefers-color-scheme 监听 + 防闪烁脚本。
- **代码版本管理（git）**：orders/14 独立仓库，基线 → 数据库 → 前后端分离/主题 → 测试收尾分里程碑提交；/api/state.codeVersions 只读展示最近提交（无 git 时降级为空）。
- 测试：cd code && node --test → **23/23**（原 14 + upgrade 9）；
ode redcheck.mjs → 0 命中。