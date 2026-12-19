# #25 AIGC 作品标识和版权自查工具 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Kimi-K2.7-code　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/25/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#25「AIGC 作品标识和版权自查工具」**（C 级 · 40 分，T04 文化创意与内容）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：按 2025 年 9 月施行的《人工智能生成合成内容标识办法》，发布 AI 生成的图片要加标识。

**素材来源**：不提供素材。自己准备带标识和不带标识的测试图片。

**要做什么（照做，一条不漏）**
1. 检查图片是否加了显式 AI 标识
2. 写入和读取文件元数据里的隐式标识
3. 登记每件作品的素材来源

**硬性验收（必须全部做到，我逐条验）**
1. 导师现场给 20 张图片，判断正确 ≥18 张（40 分）— 验法：导师现场给 20 张图，数判断对了 ≥18 张
2. 元数据写入后可读回（25 分）— 验法：写入标识元数据后再读回，看字段是否一致可读
3. 登记表可导出（20 分）— 验法：点导出，打开表格核对字段是否齐全
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 20 张图判对 ≥18；元数据写入（`aigc`、`source`、`license`、`generatedBy`）后能读回；登记表导出 CSV。
- **不得提供任何「去除他人标识/去水印」功能**，界面也不许出现这类入口。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**audit** — Verify a change against its source
- 为什么：版权自查=审计表：每条规则左边打勾右边看证据
- 色：黑白灰 + 通过绿 #2f855a + 不符红 #c53030
- 字：等宽 + 黑体
- 布局骨架：开场—Align old and new per field. Mark changes by shape and one accent.；转折—Apply only the choice. Update open counts and totals. Offer original and undo.；手机—Stack pairs by field. Filter to changes. Keep position on choice.
- 验收做全后的升级：1) 20 张图判对 ≥18 的批量测试页；2) 元数据字段可写可读（aigc/source/license/generatedBy）；3) 登记表导出 CSV；4) 规则清单公开（5 条）
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Audit review of AI labels, reconcile certificate against source" --from audit --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关判定文案是否 AI 生成（本地规则回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 工具不得用于去除他人标识（怎么保证：工具只做“添加标识 + 查验标识”，代码里不存在任何去水印/移除标识函数与按钮；redcheck 扫“去水印/removeWatermark”）

**本单加严禁区**
- 禁止任何“去水印/去除 AI 标识”功能或入口
- 禁止提供规避检测的方法
- 禁止“最/第一”等极限词

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/25/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-25","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/标识与元数据字段说明.md`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/25` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Kimi-K2.7-code · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/25/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
