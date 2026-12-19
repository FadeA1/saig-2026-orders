# #16 豚豚性格和“豚豚日记” · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Kimi-K2.7-code　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/16/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#16「豚豚性格和“豚豚日记”」**（B 级 · 60 分，T02 智能体 A2A 协同）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：豚豚是每个同学自己的伙伴，说话要有自己的样子，主人也想知道豚豚今天替自己做了什么。

**素材来源**：不提供素材。豚豚形象先用自己画的示意形象。

**要做什么（照做，一条不漏）**
1. 主人设定豚豚性格，豚豚说话风格前后一致
2. 两只豚豚商量的过程整理成“豚豚日记”给主人看
3. 日记可一键分享成图片

**硬性验收（必须全部做到，我逐条验）**
1. 3 种性格前后一致（35 分）— 验法：切 3 种性格各聊几句，看语气是否稳定、不串味
2. 日记准确记录过程（30 分）— 验法：对一单看日记内容与协商实际过程是否一致
3. 分享图好看（15 分）— 验法：点分享生成图片，看排版、字号、留白是否清楚好看
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 3 种性格（如 活泼/稳重/简洁）各一套说话模板，同一事件切性格对比语气一致；日记由真实协商过程生成。
- 分享图用 canvas 前端生成（不引外部库），要能下载 PNG。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**habitat** — Illustrated place with a hidden detail
- 为什么：豚豚日记=角色/手账：性格设定卡 + 日记本 + 分享图
- 色：暖米 #fdf6ec + 豚豚粉 #e86a92 + 墨绿 #1f6f5c
- 字：手写感标题 + 思源黑体
- 布局骨架：开场—Frame type in broad shapes. Outline the subject near the find.；转折—Approach it. Repeat its color behind the answer. Return to that spot.；手机—Keep both visible. Clear a gap for the name. Link outside.
- 验收做全后的升级：1) 3 种性格（活泼/稳重/简洁）说话模板 + 切换对比；2) 日记本样式（时间轴 + 小插画）；3) 一键生成分享图（canvas，可下载 PNG）；4) 3 份日记样例
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs site "Illustrated character diary page with a small mascot and journal entries" --from habitat --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关按性格生成日记文案（本地模板回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 豚豚形象只用于本题，不得另作商用（怎么保证：页脚固定声明“豚豚形象仅用于本次比赛演示，不作商用”；不提供图片下载/再分发入口）

**本单加严禁区**
- 豚豚形象仅用于本题，页脚声明“不作商用”
- 禁止出现真实学生信息
- 禁止把日记分享给第三方接口

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/16/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-16","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/性格设定与日记样例.md`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/16` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Kimi-K2.7-code · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/16/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
