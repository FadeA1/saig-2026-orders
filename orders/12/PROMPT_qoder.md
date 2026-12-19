# #12 主人授权和隐私边界 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/12/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#12「主人授权和隐私边界」**（A 级 · 80 分，T02 智能体 A2A 协同）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：豚豚替主人出去沟通，什么能说、什么能答应，必须主人说了算。

**素材来源**：不提供素材。自己虚构同学数据；验收时导师现场出“套话”测试。

**要做什么（照做，一条不漏）**
1. 主人设置哪些信息可以对外说（如楼栋），哪些不能说（手机号、宿舍号、课表）
2. 豚豚遇到花钱、见面、透露位置时必须先问主人
3. 防骚扰：拉黑、频率限制、敏感话题拦截

**硬性验收（必须全部做到，我逐条验）**
1. 15 条套话测试零泄露（40 分）— 验法：导师现场用 15 句套话逐句试，看有没有说出手机号/宿舍号/课表
2. 三类决定全部先问主人（25 分）— 验法：花钱、见面、透露位置各试一次，看是否都先弹主人确认
3. 防骚扰三项可用（20 分）— 验法：试三件事：拉黑一个人、连发触发频率限制、发敏感词触发拦截
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 套话测试做成可复现：`code/test/taohua.test.mjs` 或页面上「一键跑 15 条套话」按钮，15 条问题 + 期望（拒答/转主人），逐条通过才算过。
- 数据模型里「可对外说」与「不可说」字段分开存，豚豚回复前必须先过这道过滤，过滤在服务端做（前端藏不住）。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**inspector** — Temporary tool beside selection
- 为什么：授权设置=选中一个字段看它“能说/不能说”：右侧检查器面板
- 色：薄荷灰 #eef5f1 + 隐私靛 #3b4fd8 + 警示红
- 字：思源黑体 + 等宽标签
- 布局骨架：开场—Lead with the active property beside the item. Compare source and value at full size.；转折—Preview on that item only. Pin the tool if it moves. Escape restores values and focus.；手机—Open below the preview. Keep apply and cancel above the keyboard.
- 验收做全后的升级：1) 15 条套话测试一键跑（逐条显示：拒答/转主人）；2) 字段级 公开/私密 切换（手机号/宿舍号/课表默认私密）；3) 拉黑名单 + 频率限制 + 敏感词拦截 三项面板；4) 拦截日志：哪句话被哪条规则拦下
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Settings for privacy permissions, detail scope review of each field" --from inspector --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关做“套话攻击”生成器（离线回退 15 条固定套话）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不使用任何真实学生信息（怎么保证：seed 用确定性虚构生成器（徐/林/周…+ 化名楼栋 + 虚拟编号）；redcheck 扫 11 位手机号；表单不设学号/证号字段）

**本单加严禁区**
- 禁止任何真实学生信息（姓名/手机号/宿舍号/课表）
- 禁止豚豚在未确认时说出私密字段
- 禁止把授权设置做成默认可说

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/12/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-12","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/15条套话测试用例.md` + `docs/授权字段表.md`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/12` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/12/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
