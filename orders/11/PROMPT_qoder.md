# #11 豚豚帮我找人带饭：A2A 互助单全流程 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/11/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#11「豚豚帮我找人带饭：A2A 互助单全流程」**（S 级 · 100 分，T02 智能体 A2A 协同）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：同学对自己的豚豚说“谁能帮我带份饭”，豚豚去找其他同学的豚豚商量，最后有同学帮忙带回来。

**素材来源**：不提供素材。选手自己虚构至少 20 个同学（性格、楼栋、空闲时间），全部用虚拟数据。

**要做什么（照做，一条不漏）**
1. 我的豚豚把一句话拆成任务卡（要什么、送到哪、几点前、愿意付多少跑腿费）
2. 按协议发给附近同学的豚豚；对方豚豚按主人预设规则先筛，再问主人愿不愿意接
3. 双方豚豚确认价格、时间、地点，完成后互评
4. 写一份豚豚之间的消息格式（JSON）文档，可参考开放的 A2A 协议

**硬性验收（必须全部做到，我逐条验）**
1. 一句话到完成一单全流程跑通（35 分）— 验法：输入「谁能帮我带份饭」，3 个豚豚窗口演到互评结束
2. 每一步花钱、见面的决定都经过主人确认（20 分）— 验法：把跑腿费改成非 0、把见面设成必须本人同意，看是否卡在待确认
3. 消息格式文档清楚、别人能照着接（20 分）— 验法：打开 PROTOCOL.md，看 6 种消息是否都有示例、字段说明、时序
4. 对话自然、主人随时看得到进度（15 分）— 验法：看顶部状态条是否随流程前进；读豚豚对话是否像人说的
5. 说明完整（10 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 无额外提醒，按验收表做全

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**peek** — Small figure follows a change
- 为什么：豚豚=跟着任务跑的小角色：对话气泡里小豚豚随状态变化出现（发单/协商/待确认/送达），三栏并排（主人端/豚豚端/协商日志）
- 色：奶油白 #fbf8f1 + 豚豚粉 #e86a92 + 墨绿 #1f6f5c
- 字：圆体标题 + 思源黑体正文
- 布局骨架：开场—Place the figure low on one edge and its object high opposite. State the offer.；转折—Follow the object on change. Leave the result in text.；手机—Bring object and action closer. Keep hit areas clear.
- 验收做全后的升级：1) 接入 DeepSeek 网关让豚豚真的会说话（没 Key 时用本地模板兜底，页面显示“模板模式”）；2) 一键演示按钮：自动跑通一单并逐步高亮状态条；3) 协议 JSON 实时预览（每条消息生成即显示）；4) 互评后信用分即时刷新
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Chat assistant that follows a task, small helper shows how the errand is going" --from peek --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：POST /api/llm/chat 调网关 DeepSeek（Key 走服务端环境变量，前端不暴露）；失败自动降级本地模板
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不使用任何真实学生信息（怎么保证：seed 用确定性虚构生成器（徐/林/周…+ 化名楼栋 + 虚拟编号）；redcheck 扫 11 位手机号；表单不设学号/证号字段）
2. 比赛中不接真实支付，用虚拟积分（怎么保证：不出现任何支付接口、收款码、二维码收款、银行卡字段；只用“豚币”虚拟积分；redcheck 扫 alipay/wechatpay/收款码）

**本单加严禁区**
- 禁止出现真实学校名/手机号/学号/宿舍门牌
- 禁止任何支付接口、二维码、收款码，只用“豚币”虚拟积分
- 禁止单笔跑腿费超过 50（前后端双拦）
- 禁止跳过主人确认自动推进

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/11/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-11","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥7 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`code/PROTOCOL.md`（6 种消息 task_card / offer / ask_owner / confirm / done / rate 的字段表、示例 JSON、时序图）

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 5 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/11` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/11/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
