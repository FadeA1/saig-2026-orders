# #24 文化活动策划和报名助手 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Kimi-K2.7-code　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/24/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#24「文化活动策划和报名助手」**（B 级 · 60 分，T04 文化创意与内容）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：小型文化活动多，每次策划、做海报、收报名都要从头来。

**素材来源**：不提供素材。活动主题自己拟一个江岸本地文化活动。

**要做什么（照做，一条不漏）**
1. 输入主题，出策划案、宣传文案、海报
2. 生成报名表和自动提醒
3. 活动后出一页小结

**硬性验收（必须全部做到，我逐条验）**
1. 策划案可执行（35 分）— 验法：看方案里时间、地点、人员、物料、预算五项是否齐全
2. 报名和提醒跑通（30 分）— 验法：现场报名一人，看名单是否出现、提醒是否发出
3. 海报可用（20 分）— 验法：打开海报看尺寸、文案、清晰度是否能直接用
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 无额外提醒，按验收表做全

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**playbill** — Event led by name, date or place
- 为什么：活动策划=节目单：日期/场地做主角，报名在底部
- 色：米色 #fdf8ef + 朱砂 #b23a2f + 墨黑
- 字：宋体标题 + 等宽日期
- 布局骨架：开场—Run the organizer up the spine. Enlarge the event. Include date or place.；转折—Open the schedule there. End on availability or contact.；手机—Lay the spine flat. Group date, place and action. Keep native numerals.
- 验收做全后的升级：1) 策划案模板（目标/流程/物料/预算/分工）；2) 报名表 + 名单导出 CSV；3) 提醒（站内 + 可下载 ics 日历）；4) 海报生成（模板 + AI 标识）
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs site "Event programme led by name date and place, booking tickets" --from playbill --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成策划案骨架（人工核）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 报名信息只用于本活动（怎么保证：报名表只收称呼 + 联系方式（虚构示例）+ 场次；页面固定用途声明；不提供导出给第三方/营销用途的入口）

**本单加严禁区**
- 禁止报名信息用于活动以外用途
- 禁止未同意群发提醒
- 禁止“最/第一”等极限词

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/24/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-24","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/24` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Kimi-K2.7-code · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/24/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
