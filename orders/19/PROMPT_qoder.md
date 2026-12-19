# #19 外卖评价回复助手 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Kimi-K2.7-code　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/19/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#19「外卖评价回复助手」**（C 级 · 40 分，T03 小店与本地生活）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：每天几十条评价，差评没及时回会影响生意。

**素材来源**：不提供素材。自己写或生成 50 条模拟评价。

**要做什么（照做，一条不漏）**
1. 读入评价，按好评、中评、差评分类
2. 生成回复草稿，店主确认后才发出
3. 差评即时提醒店主

**硬性验收（必须全部做到，我逐条验）**
1. 分类准确 ≥90%（35 分）— 验法：给 10 条真实评价，数分类对了多少 ≥9
2. 回复得体、不套话（30 分）— 验法：看生成回复是否针对这条评价的具体内容，不是空话模板
3. 必须店主确认才发出（20 分）— 验法：生成回复后不点确认，看消息是否没发出去
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 店主确认才发出：回复生成后进草稿箱，点「确认发送」才出站；分类 ≥90% 用内置样本集自测。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**steps** — Two lines step across a change
- 为什么：评价回复=两行错位对照：上面顾客原文、下面店主回复，中间一步“改一版”，草稿箱在侧
- 色：评价白 #fafafa + 好评绿 #2f855a + 差评红 #c53030
- 字：思源黑体
- 布局骨架：开场—Indent support to match the second phrase.；转折—Align the lines as the example changes. Expand to a working view.；手机—Tighten the indent. Step in again for the example.
- 验收做全后的升级：1) 评价分类（好评/中评/差评/其他）自动打标；2) 生成回复进草稿箱，店主确认才发出；3) 回复模板可编辑；4) 导出本月回复台账
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs software "Reply drafts, two lines step across a change, review answer beside review" --from steps --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成回复文案（本地模板回退），**必须老师人工确认才可发出**
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不生成假评价、不刷好评（怎么保证：评价只能由“订单已完成”状态触发（服务端校验订单状态与是否已评），每单只能评一次；没有批量写评价/匿名灌水接口）
2. 回复不得泄露顾客信息（怎么保证：顾客姓名/称呼做脱敏（只显示姓 + 星号），回复模板里不出现手机号/地址；redcheck 扫 11 位手机号）

**本单加严禁区**
- 禁止生成假评价、刷好评
- 禁止回复泄露顾客信息（手机号/地址）
- 禁止未确认自动发送
- 禁止极限词

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/19/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-19","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/19` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Kimi-K2.7-code · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/19/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
