# #28 施工进度和现场验收打卡 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Kimi-K2.7-code　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/28/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#28「施工进度和现场验收打卡」**（B 级 · 60 分，T05 活动与空间布置）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：几十个点位同时搭建，负责人不知道哪里还没装好。

**素材来源**：不提供素材。点位清单自己拟，可现场拍 SAIG 的布置做演示。

**要做什么（照做，一条不漏）**
1. 师傅按点位拍照打卡
2. 自动对照点位清单，标出已完成、缺项、和效果图不符
3. 出进度表发给负责人

**硬性验收（必须全部做到，我逐条验）**
1. 打卡 ≤3 步（30 分）— 验法：现场点一遍打卡，数用了几步 ≤3
2. 进度表正确（30 分）— 验法：看进度表与实际点位打卡状态是否一致
3. 能识别明显和效果图不符（20 分）— 验法：传一张明显不符的现场图，看是否被标出不符
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 打卡 ≤3 步：点开 → 拍照/勾选 → 提交；进度表按点位聚合；能识别明显与效果图不符（用简单规则或文本比对，不引入外部模型）。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**handover** — Work stages with a handover
- 为什么：现场打卡=工序交接：阶段看板 + 点位进度表
- 色：工地黄 #f2b705 + 石灰 #3a3a3a + 白
- 字：粗黑体 + 等宽
- 布局骨架：开场—Give each stage a column and total. Widen the bottleneck for cause and next step.；转折—Move by named action. Update both counts. Roll back on failure. Say who acts next.；手机—Show one stage and adjacent counts. Move by button. Keep completed work in reach.
- 验收做全后的升级：1) 打卡 ≤3 步（选点位→勾选→提交）；2) 进度表按点位聚合；3) 与效果图不符提示；4) 照片（虚构）缩略图
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Construction tasks board with handover stages, kanban of checkpoints" --from handover --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关提取打卡备注；不接外部存储
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 照片只用于项目内部（怎么保证：照片只存在本项目 data/ 目录，不提供公开分享链接；打卡页标注“仅项目内部可见”）

**本单加严禁区**
- 禁止上传真实工地照片到第三方
- 禁止收集工人个人信息
- 禁止自动认定“验收通过”

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/28/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-28","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/28` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Kimi-K2.7-code · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/28/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
