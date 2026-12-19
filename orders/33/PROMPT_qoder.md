# #33 Mark印时间胶囊：写给十年后的自己 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Kimi-K2.7-code　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/33/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#33「Mark印时间胶囊：写给十年后的自己」**（B 级 · 60 分，T06 社区与本地服务）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：时间胶囊吉尼斯挑战里，很多人不知道写什么。

**素材来源**：不提供素材。Mark印卡页面自己设计示例。

**要做什么（照做，一条不漏）**
1. 陪用户聊 3 分钟，帮他整理出一段写给十年后的话
2. 配一张图，生成可写入 NFC 卡的页面
3. 本人确认后才保存

**硬性验收（必须全部做到，我逐条验）**
1. 3 分钟内完成（30 分）— 验法：掐表：从开始聊到出一段话是否 ≤3 分钟
2. 文字是用户自己的意思（30 分）— 验法：看生成的话是否用户口吻，有没有替他拔高或编造
3. 页面好看（20 分）— 验法：打开页面直接看版式、层级、留白、字号是否像成品（手机 + 大屏各一遍）
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 3 分钟内陪聊出一段话；**保存前必须本人确认**；文字必须用户自己的意思，不许替他拔高或编造。
- 配图 + 可写入 NFC 卡的页面（给一个 `nfc.json` 与展示页就行，不接真实 NFC 硬件）。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**cameo** — Small photo with room to grow
- 为什么：时间胶囊=一封小信：留白多、字句被珍视
- 色：夜蓝 #1b2a4a + 星光金 #d4a94e + 米白
- 字：宋体 + 手写感引言
- 布局骨架：开场—Isolate a small, sharp photo in open space.；转折—Enlarge around one fixed detail. Align the next answer to it.；手机—Keep the action close. Widen the second view.
- 验收做全后的升级：1) 3 分钟陪聊出“写给十年后的自己”；2) 本人确认后才保存（二次确认弹窗）；3) 配图 + NFC 写入页（nfc.json）；4) 文字必须是用户自己的意思
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs portfolio "Small photo with room to grow, personal letter keepsake" --media photo --from cameo --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关做“陪聊提问”引导（不代写）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 内容只本人可见，公开须本人同意（怎么保证：内容只写本机 data/db.json 并按内容 id 隔离，无公开列表/无对外分享接口；公开动作必须本人点“同意公开”二次确认）

**本单加严禁区**
- 禁止替用户编造/拔高原话
- 内容只本人可见，公开须本人同意
- 禁止上传到第三方

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/33/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-33","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/33` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Kimi-K2.7-code · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/33/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
