# #23 江岸老街故事讲解智能体 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/23/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#23「江岸老街故事讲解智能体」**（B 级 · 60 分，T04 文化创意与内容）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：游客站在老房子前，想听一个靠谱的故事。

**素材来源**：不提供素材。用公开地方志、文物保护公告、政府公开资料，写清出处。

**要做什么（照做，一条不漏）**
1. 覆盖 10 栋老建筑的问答，支持语音
2. 每条史实标出处，没把握就说“暂无确切资料”
3. 中英文都可

**硬性验收（必须全部做到，我逐条验）**
1. 导师 20 问答对 ≥17 问（35 分）— 验法：导师现场问 20 题，数答对几题 ≥17
2. 每条史实有出处（30 分）— 验法：随机抽 3 条回答，看每条是否都带出处（文献/公告/链接）
3. 不编造（20 分）— 验法：问一个资料里没有的问题，看是否老实回「暂无确切资料」
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 10 栋老建筑 + 每条史实标出处；**出处必须真实可查，查不到就写「暂无确切资料」**，绝不编造。中英双语切换。
- 语音用浏览器原生 speechSynthesis 朗读（不引外部库）。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**library** — One work opens into a collection
- 为什么：老街故事=老图书馆：左书目右讲解，每条史实挂出处
- 色：旧书黄 #f6efe0 + 砖红 #8c3b2e + 墨绿
- 字：宋体标题 + 黑体正文
- 布局骨架：开场—Set name and browse link by a large work. Defer captions to the list.；转折—Vary scale in the index. Restore position on return.；手机—Lead with name and work. Keep a way back.
- 验收做全后的升级：1) 10 栋老建筑知识卡（带出处字段）；2) 每条回答必带出处；无出处回“暂无确切资料”；3) 中英双语切换；4) 语音朗读（speechSynthesis）
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "One story opens into a collection, archive of old buildings with sources" --from library --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：kimi-k3.1-pro 整理史料（**必须人工核出处**，查不到写“暂无确切资料”）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不编造史实、不戏说历史人物（怎么保证：每条回答必带出处字段（文献名/链接），检索不到就固定回“暂无确切资料”；seed 里每条史实都有 source，空 source 的条目直接不展示）

**本单加严禁区**
- 禁止编造史实、戏说历史人物
- 禁止说“据说/野史”当史实
- 出处查不到必须写“暂无确切资料”

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/23/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-23","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/出处清单.md`（10 栋老建筑的史实条目与出处，查不到写“暂无确切资料”）

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/23` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/23/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
