# #13 互助单担保结算（沙盒） · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/13/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#13「互助单担保结算（沙盒）」**（A 级 · 80 分，T02 智能体 A2A 协同）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：同学之间小额互助，要让付钱的人放心、跑腿的人拿得到钱。

**素材来源**：不提供素材。自己建虚拟积分账户。

**要做什么（照做，一条不漏）**
1. 下单时冻结跑腿费，确认收到后放款
2. 超时没接单自动退回，有争议转人工
3. 每单有完整账目流水

**硬性验收（必须全部做到，我逐条验）**
1. 冻结、放款、退回、争议四种情况都跑通（40 分）— 验法：四种状态各走一遍，看冻结金额、放款、自动退回、转人工是否都对
2. 账目流水对得上（25 分）— 验法：对账：账户余额变动是否等于每笔流水累加，逐笔可查
3. 单笔和每日金额上限可设（15 分）— 验法：把单笔/每日上限改小，看超限被拒、限额内能过
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 状态机写死四态：冻结 → 放款 / 退回 / 争议→人工；每次状态变化都写一条流水（时间、金额、原因、单号）。
- 单笔上限默认 50、每日上限可配置；金额一律用「豚币」整数，不算小数。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**distribution** — Claims on a shared amount
- 为什么：担保结算=同一笔钱分到几个桶：冻结/放款/退回/争议四桶看板
- 色：象牙 #faf7f2 + 担保金 #b7791f + 状态色
- 字：思源黑体 + 等宽金额
- 布局骨架：开场—Set remaining capacity in a solid margin. Contrast claims beside it. Include units per row.；转折—Preview both sides. Name conflicts. Restore the last valid value on cancel.；手机—Hold one total above the claim. Group destination, quantity and effect.
- 验收做全后的升级：1) 四态状态流转图（SVG 手绘）；2) 每单流水时间线（时间/金额/原因/操作人）；3) 超时没接单自动退回（可看到超时计时）；4) 争议单转人工，人工可裁决
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Escrow balance allocation, payouts ledger reconcile of shared amount" --from distribution --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成争议说明（本地模板回退）；全本地积分账本，不接支付
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 比赛中不接真实支付（怎么保证：不出现任何支付接口、收款码、二维码收款、银行卡字段；只用“豚币”虚拟积分；redcheck 扫 alipay/wechatpay/收款码）
2. 单笔上限默认 50 元，避免变成大额交易（怎么保证：输入框 max=50 + 服务端校验 >50 返回 400；常量 MAX_PER_ORDER=50 只有一处定义，测试断言 50 通过、51 拒绝）

**本单加严禁区**
- 禁止任何真实支付/银行卡/收款码
- 禁止单笔超过 50 元（默认上限 50，可设但不得超）
- 禁止账目数据对外导出给第三方

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/13/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-13","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/状态流转图.md` + `docs/流水字段表.md`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/13` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/13/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
