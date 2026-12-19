# #14 互评与信用规则 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/14/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#14「互评与信用规则」**（B 级 · 60 分，T02 智能体 A2A 协同）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：谁靠谱，要有一套大家都看得懂、不容易刷的规则。

**素材来源**：不提供素材。自己生成至少 200 条模拟订单记录。

**要做什么（照做，一条不漏）**
1. 完成后双方互评
2. 算出履约率和信用分，规则对所有人公开
3. 识别刷分（同两人反复互评等）

**硬性验收（必须全部做到，我逐条验）**
1. 信用分计算和公开规则一致（35 分）— 验法：照公开规则手算一个同学的分数，与页面显示比对
2. 能识别 3 种刷分方式（30 分）— 验法：用三种刷分样本（同两人互评、低分报复、小号批量）看是否被标出
3. 界面清楚（15 分）— 验法：打开页面直接看，核心数字与规则一眼能懂
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 信用规则一页 + 200 条模拟订单：`docs/信用规则说明.md` 写清公式，页面能按公式复算。
- 3 种刷分：同两人反复互评、给低分对手、批量小号互评——各给一组样本 + 判定标记。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**ledger-room** — Dense comparison with a stable key
- 为什么：信用分=大量记录里看规律：200 条记录表格 + 公式 + 刷分样本
- 色：纸灰 #f2f1ed + 信用蓝 #2b6cb0 + 刷分红
- 字：等宽数字 + 黑体
- 布局骨架：开场—Darken row names. Align units and values. Tint selection. Filter by heading.；转折—Pin names. Update rows and totals together. Show denominators. Separate zero from missing.；手机—Lead with the key pair. Keep names visible and the full table available.
- 验收做全后的升级：1) 信用分公式一页（可手算复现）；2) 3 种刷分模式样本集 + 判定依据展示；3) 履约率/信用分排行榜（公开规则）；4) 200 条模拟订单生成器（可复现种子）
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Credit score ledger, dense comparison of transactions and ratings" --from ledger-room --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成 200 条模拟订单文本（离线可复用已生成 JSON）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 信用分只在互助场景内使用，不对外提供（怎么保证：信用分只在互助页内展示，不提供导出按钮、不提供对外查询 API；接口文档标注“仅互助场景”）

**本单加严禁区**
- 信用分只在互助场景使用，禁止对外提供/导出
- 禁止展示真实人员姓名
- 禁止把刷分判定写成自动封禁

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/14/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-14","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/信用规则说明.md` + `docs/刷分样本说明.md`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/14` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/14/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
