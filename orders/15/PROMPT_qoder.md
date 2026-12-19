# #15 需求匹配：派给最合适的几个豚豚 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/15/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#15「需求匹配：派给最合适的几个豚豚」**（B 级 · 60 分，T02 智能体 A2A 协同）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：一条求助群发给所有人会变成骚扰，要先派给最可能接的几个人。

**素材来源**：不提供素材。自己虚构同学和求助数据；验收时导师现场发求助。

**要做什么（照做，一条不漏）**
1. 按距离、空闲时间、意愿、信用给候选人排序
2. 每次最多问 3 个豚豚，没人接再扩大
3. 解释为什么选了这几个人

**硬性验收（必须全部做到，我逐条验）**
1. 导师现场发 10 条求助，平均 3 轮内有人接（35 分）— 验法：连发 10 条求助，数每条在第几轮有人接，平均 ≤3 轮
2. 每轮不超过 3 人（25 分）— 验法：发一条求助，看一轮实际问了几个豚豚 ≤3
3. 排序理由可读（20 分）— 验法：看候选人列表，每条「为什么排这个位置」是不是人话
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 排序理由必须是人话（为什么排第 1、为什么没选它），每轮最多问 3 个；没人接再扩大，扩大要有记录。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**roster** — Resources by time or capacity
- 为什么：匹配排序=资源按时间/容量排：候选人卡片带 4 项打分 + 理由
- 色：浅蓝灰 #eef2f7 + 匹配青 #2c7a7b + 未命中灰
- 字：思源黑体 + 等宽时段
- 布局骨架：开场—Pin resources beside a pale grid. Map time or capacity to position. Mark conflicts by texture and text.；转折—Preview displaced work and free space before commit. Restore both on cancel.；手机—List times and capacity by day or group. Show conflicts before confirming a move.
- 验收做全后的升级：1) 排序理由可视化（距离/空闲/意愿/信用 四维打分明细）；2) 每轮最多 3 人 → 没人接自动扩大（扩大有记录）；3) 10 条求助批量测试，平均 3 轮内有人接；4) 可现场发求助看实时匹配
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Match requests to helpers by availability and capacity, shifts schedule" --from roster --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成“求助”文本或排序解释
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不使用任何真实学生信息（怎么保证：seed 用确定性虚构生成器（徐/林/周…+ 化名楼栋 + 虚拟编号）；redcheck 扫 11 位手机号；表单不设学号/证号字段）

**本单加严禁区**
- 禁止使用真实学生信息或真实位置
- 禁止一次问超过 3 个豚豚
- 禁止无理由的排序（每条必须给理由）

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/15/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-15","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/匹配打分规则.md`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/15` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/15/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
