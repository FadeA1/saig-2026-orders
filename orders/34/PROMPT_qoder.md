# #34 助残机器人咖啡厅远程上岗排班 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/34/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#34「助残机器人咖啡厅远程上岗排班」**（B 级 · 60 分，T06 社区与本地服务）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：残疾人同胞在家远程操控机器人上岗，需要排班、培训和计时结算。

**素材来源**：不提供素材。自己虚构 20 位员工设定。

**要做什么（照做，一条不漏）**
1. 按每个人可工作的时段自动排班
2. 在线培训打卡和上岗计时
3. 界面支持读屏、大字、语音操作

**硬性验收（必须全部做到，我逐条验）**
1. 排班满足每人时段（30 分）— 验法：逐人核对排班表，是否都落在其可工作时段内
2. 计时结算正确（25 分）— 验法：对计时与结算金额：时长 × 单价是否一致
3. 读屏和语音操作可用（25 分）— 验法：开读屏软件走一遍主流程；再说一句话看能不能操作
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 无障碍是硬指标：读屏（aria-label/语义标签）、大字（字号可调 ≥18px）、语音操作（原生 speech API）。
- **用「残疾人同胞」表述，不展示任何具体员工影像，演示用虚拟员工。**

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**agenda** — Bookings with conflicts in context
- 为什么：排班=时段×人的预约表：班次冲突在格子旁直接标出来，大字高对比，读屏/语音/键盘全可用
- 色：咖啡棕 #4b3621 + 奶白 #fdf8f0 + 无障碍蓝
- 字：大字号黑体 + 高对比
- 布局骨架：开场—Align times by a wide booking lane. Size by known duration only. Mark conflicting entries.；转折—Keep time fixed across resources and days. Preview gaps and affected neighbors before save.；手机—Show a day and next gap. Group names, times and conflicts. Restore position.
- 验收做全后的升级：1) 按可工作时段自动排班（矩阵）；2) 在线培训打卡 + 上岗计时结算；3) 读屏 aria + 大字（≥18px）+ 语音操作；4) 无障碍对比度 ≥4.5:1
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Shift schedule bookings with conflicts, accessible roster by time slot" --from agenda --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成排班说明（离线规则回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不使用真实员工信息（怎么保证：seed 用确定性虚构生成器（徐/林/周…+ 化名楼栋 + 虚拟编号）；redcheck 扫 11 位手机号；表单不设学号/证号字段）
2. 界面和文字尊重每一位员工（怎么保证：界面无障碍检查：对比度 ≥4.5:1、字号 ≥18px、语义标签 + aria-label；文案统一用“残疾人同胞”，不出现任何具体员工影像）

**本单加严禁区**
- 禁止使用真实员工信息
- 禁止展示具体员工影像（用虚拟员工）
- 禁止按残障类型做限制性描述；统一称“残疾人同胞”

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/34/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-34","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/34` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/34/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
