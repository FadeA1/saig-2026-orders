# #26 活动布置方案智能体（开幕式现场发单） · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/26/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#26「活动布置方案智能体（开幕式现场发单）」**（S 级 · 100 分，T05 活动与空间布置）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：客户常说“下周办场活动，帮我出方案、报个价”，一个方案团队要忙好几天。

**素材来源**：不提供素材。场地照片可现场拍 SAIG 会场或用公开图片；平面图自己画；价格表自己拟一份示例，系统里能改。

**要做什么（照做，一条不漏）**
1. 客户发来场地照片、平面图和活动需求
2. 30 分钟内出齐：布置方案和点位图、效果图、物料清单（尺寸、材质、数量）、按价格表出的报价单
3. 设计师稍改就能发客户

**硬性验收（必须全部做到，我逐条验）**
1. 四样东西 30 分钟内出齐（30 分）— 验法：掐表：从发场地照+需求到方案/点位图/效果图/物料清单/报价齐 ≤30 分钟
2. 点位和尺寸与平面图对得上（25 分）— 验法：逐个点位比对平面图上的坐标与尺寸是否对得上
3. 报价按价格表算、无算错（20 分）— 验法：拿价格表逐项复算报价，看有没有算错
4. 效果图能给客户看（15 分）— 验法：看效果图是否像成品、是否带「示意」标
5. 说明完整（10 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 四样东西一次出齐：方案 + 点位图（SVG 本地画）+ 效果图（qwen-image 出图，标「示意」）+ 物料清单（尺寸/材质/数量）+ 按价格表算的报价单。
- 用 2 个场地各跑一遍，成品存 `docs/demo-site-1.md`、`docs/demo-site-2.md`。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**model-table** — Small world from above
- 为什么：布置方案=俯视平面图：点位图是主角，效果图在侧
- 色：暖木 #f3e8d5 + 蜂鸟黄 #e0a020 + 草绿
- 字：粗黑体 + 等宽尺寸
- 布局骨架：开场—Share floor and light across a model or paper plan.；转折—Lift one part to life size. Show it working. Return it changed.；手机—Turn the plan upright. Name parts if sides switch. Keep one set of controls.
- 验收做全后的升级：1) 平面图 SVG 手绘（网格 + 点位 + 尺寸标注）；2) 效果图 AI 生成并标“示意”；3) 物料清单（尺寸/材质/数量）+ 报价按价格表算；4) 2 个场地各跑一遍
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Small world from above, floor plan model of an event layout" --from model-table --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- qwen-image-3.0-pro 出效果图（占位回退 2 张），标注“示意图”
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 效果图标注“示意”，避免当成实景（怎么保证：效果图右下角烧进“示意图”角标 + 元数据 kind:"illustration"；报价与物料表页眉写“效果图为示意，非实景”）

**本单加严禁区**
- 效果图必须标“示意/示意图”，禁止当实景
- 禁止把报价写成“一口价/最低价”
- 禁止用未授权素材

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/26/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-26","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥7 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/demo-site-1.md`、`docs/demo-site-2.md`（两个场地的完整成品）

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 5 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/26` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/26/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
