# #32 巴公房子中英文住客助手 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/32/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#32「巴公房子中英文住客助手」**（B 级 · 60 分，T06 社区与本地服务）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：外宾和选手住巴公房子，想知道入住、早餐、周边和这栋楼的历史。

**素材来源**：不提供素材。用巴公房子公开资料和自己拟的住宿须知。

**要做什么（照做，一条不漏）**
1. 中英文问答：入住、设施、周边、交通
2. 讲巴公房子历史，史实标出处
3. 需要人工时一键转前台

**硬性验收（必须全部做到，我逐条验）**
1. 20 问答对 ≥17 问（35 分）— 验法：现场问 20 题，数答对 ≥17
2. 英文自然（25 分）— 验法：切英文聊 3 句，看用词是否地道、不像机翻
3. 转人工可用（20 分）— 验法：点转人工，看是否接通或能留言、留资
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 中英文双语：英文要自然（不是逐词翻）；转人工要能留言留资；20 问答对 ≥17。
- 住客信息不收集证件号；只存房间号与称呼。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**sightline** — Long view to a destination
- 为什么：住客助手=老街建筑：左建筑故事右对话，双语切换
- 色：砖红 #a43b2f + 米白 #fbf7ef + 墨绿
- 字：宋体 + 衬线英文字体
- 布局骨架：开场—Aim two edges at the subject. Keep the offer left.；转折—Cut closer along the same axis. Show the way in. Two stills work.；手机—Keep the path clear and words below.
- 验收做全后的升级：1) 20 问答对 ≥17；2) 中英双语自然切换；3) 转人工（留言留资）；4) 不收集证件信息
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs site "Guest guide, long view to a destination, story of the building" --from sightline --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：kimi-k3.1-pro 生成双语答疑（人工核史实）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不收集住客证件信息（怎么保证：表单字段只有房间号 + 称呼；没有证件号/护照号输入框，数据库 schema 里也没有这些字段）

**本单加严禁区**
- 不收集住客证件信息
- 禁止编造建筑史实
- 禁止“最/第一”等极限词

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/32/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-32","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/出处清单.md` + `docs/20问答对.md`（中英双语，≥17 条通过）

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/32` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/32/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
