# #30 OPC 市集摊主一句话开店 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/30/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#30「OPC 市集摊主一句话开店」**（A 级 · 80 分，T06 社区与本地服务）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：黎黄陂路市集摊主大多一个人经营，没时间做店铺页和客服。

**素材来源**：不提供素材。可现场采访黎黄陂路市集摊主（对方同意），或虚构 5 个摊主。

**要做什么（照做，一条不漏）**
1. 摊主说三句话，自动出店铺页、商品卡
2. 配一个能回答顾客问题的店铺智能体
3. 支持扫码分享

**硬性验收（必须全部做到，我逐条验）**
1. 三句话到店铺上线 ≤10 分钟（35 分）— 验法：摊主说三句话，掐表到店铺页出来是否 ≤10 分钟
2. 智能体回答准确（25 分）— 验法：问 3 个店里的具体问题（价格/营业时间/配料），看答得对不对
3. 页面好看（20 分）— 验法：打开页面直接看版式、层级、留白、字号是否像成品（手机 + 大屏各一遍）
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 三句话 → 店铺页 + 商品卡；店铺智能体要能答价格/营业时间/配料；扫码分享：不装包，自己用 canvas 画二维码或用 `docs/share-qr.md` 给可分享链接 + 二维码占位图。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**stage** — Performer demonstrates with one prop
- 为什么：一句话开店=舞台：三句话输入在中间，店铺页是成果展台
- 色：市集橙 #ff7a45 + 奶白 #fff9f2 + 市集蓝
- 字：手写感标题 + 黑体
- 布局骨架：开场—Draw distinct silhouettes on a wide stage.；转折—Move the prop to a full-width demo. Return it in miniature on change.；手机—Stack both between name and controls.
- 验收做全后的升级：1) 三句话 → 店铺页 + 商品卡（≤10 分钟）；2) 问答智能体（价格/营业时间/配料）；3) 扫码分享（分享链接 + 二维码占位）；4) 5 个样例店铺
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Shop page demo, performer shows a one sentence shop with one prop" --from stage --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关把三句话扩成店铺文案（本地模板回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 商品描述不夸大（怎么保证：商品文案过禁用词表（最/第一/最正宗/绝对/保证），命中就拦下并提示改词；不写功效、不写绝对化承诺）

**本单加严禁区**
- 商品描述不夸大（无极限词）
- 禁止虚构价格欺诈/以次充好描述
- 禁止用真实摊主信息（除非已同意）

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/30/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-30","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/30` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/30/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
