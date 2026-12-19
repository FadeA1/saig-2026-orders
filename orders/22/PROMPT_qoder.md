# #22 老街文创图案设计助手 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

> ⏭ **12:27 更新 → 老大说「跑 22」时先看 `orders/22/REWORK_qoder.md`。** ④ 回修版已由 dsh 复检通过（23/23、redcheck 0、验收 4/4）。**只剩 4 条文档级小修（D1–D4）**：D1 `code/package.json` engines/description → Node ≥22.5；D2 `scripts.test` → `node --test`；D3 README 接口数 11→12；D4 README 复位说明 → `db.db`。**只改文档/元数据，不改实现逻辑与测试断言**；改完跑 `cd code && node --test`（23/23）+ `npm test`（23/23）+ 在 `orders/22` 下 `node redcheck.mjs --strict`（0 命中），在 acceptance 顶部 ③ 行尾补「返工完成」。**不要重做 ④ 已做的功能；也不要改 `test/acceptance.test.mjs` 的 14 条旧断言。** 详见 `REWORK_qoder.md` / `REDTEAM.md`。之后由 WorkBuddy 用「应用发布」重发线上（线上仍旧版）。

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工（④ 回修已通过，仅剩 D1–D4 文档级小修）

---

## 一、正面任务（做什么）

你要在 `orders/22/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#22「老街文创图案设计助手」**（A 级 · 80 分，T04 文化创意与内容）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：江岸老街故事多，想快速做出一批好卖的文创。

**素材来源**：不提供素材。只用自己拍的、AI 生成的或公有领域的素材。

**要做什么（照做，一条不漏）**
1. 输入主题（如黎黄陂路、巴公房子）出 3 套文创图案
2. 自动套到明信片、帆布袋、冰箱贴，出印刷尺寸稿
3. 附素材来源表

**硬性验收（必须全部做到，我逐条验）**
1. 图案能直接打样（35 分）— 验法：导出图案文件，看是否矢量或 300dpi 够打样
2. 3 种产品尺寸正确、带出血（25 分）— 验法：导 3 种尺寸文件，逐个核对成品尺寸与出血
3. 素材来源表完整（20 分）— 验法：看素材来源表，每张图是否都有出处与许可
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 图案出 3 种产品尺寸（如 帆布袋/笔记本/明信片），带 3mm 出血；素材来源表逐张写清。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**editions** — Revisions at equal scale
- 为什么：文创图案=多版并列：三种产品尺寸并排看
- 色：老街砖 #a0522d + 青瓦 #2f6b6b + 米白
- 字：宋体 + 思源黑体
- 布局骨架：开场—Compare from one origin on neutral ground. Set version, owner and decision outside.；转折—Share zoom and position. Link notes to revisions. Flag stale reviews before action.；手机—Switch by version name above. List notes below. Keep actions off the work.
- 验收做全后的升级：1) 3 种产品尺寸（帆布袋 34×40 / 笔记本 A5 / 明信片 148×100）带 3mm 出血；2) 图案预览可换配色；3) 素材来源表（每张图出处/许可）；4) 导出打样尺寸 PNG
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Pattern revisions at equal scale, review editions of print files" --from editions --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- qwen-image-3.0-pro 生成图案（占位回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 只用自有或公有领域素材（怎么保证：每张素材在 sources 表登记来源与许可（自绘 / AI 生成 / 公有领域），页面可查；不引入任何第三方图片/字体文件）
2. AI 生成内容加标识（怎么保证：AI 生成图三处标识：图上角标、页面说明、元数据（aigc:true, generatedBy, source, license）；redcheck 扫“AI 生成”是否在产物里）
3. 历史建筑表现要尊重原貌（怎么保证：建筑图案按公开照片/文字描述的形制绘制，不做变形戏说；成品页附“形制说明”与参考来源字段）

**本单加严禁区**
- 只用自有/公有领域素材，禁止用他人版权作品
- 禁止用明星/他人肖像
- AI 图必须加“AI 生成”标识
- 禁止去除或破坏他人标识

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/22/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-22","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/22` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/22/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
