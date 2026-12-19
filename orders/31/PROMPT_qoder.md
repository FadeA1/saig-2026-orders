# #31 企业 AI 转型快速诊断 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/31/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#31「企业 AI 转型快速诊断」**（A 级 · 80 分，T06 社区与本地服务）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：企业打电话问“我们怎么用 AI”，需要 20 分钟内给出靠谱建议。

**素材来源**：不提供素材。自己虚构 3 家企业。

**要做什么（照做，一条不漏）**
1. 用对话方式问 10 个以内的问题
2. 出诊断报告：现状、3 个可落地的智能体建议、工期和价格区间
3. 报告可下载

**硬性验收（必须全部做到，我逐条验）**
1. 20 分钟内出报告（30 分）— 验法：掐表：从填完诊断问卷到报告出来是否 ≤20 分钟
2. 建议具体可落地（35 分）— 验法：看建议是否带具体动作、负责人、时间，不是空话
3. 价格区间有依据（15 分）— 验法：看报价区间的依据（案例/单价表）是否写出来
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 20 分钟内出报告：诊断问卷 → 报告（现状/建议/价格区间/优先级）；建议要具体（动作+负责人+时间），价格给区间并说明依据。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**instrument** — One outcome leads to a demo
- 为什么：转型诊断=一份报告：结论先出，论据在后
- 色：深蓝 #102a43 + 仪表青 #38b2ac + 白
- 字：等宽数字 + 黑体
- 布局骨架：开场—Set one result under a short name. Defer the demo.；转折—Trace input to result. Explain the change and one limit at reading size.；手机—Pair name and result above the controls.
- 验收做全后的升级：1) 问卷 → 20 分钟出报告；2) 建议带动作/负责人/时间（可落地）；3) 价格区间带依据（案例/单价表）；4) 报告可导出
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Diagnosis report, one outcome leads to a demo of the business" --from instrument --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：deepseek-v4-pro 生成诊断文字（离线规则模板回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不承诺收益数字（怎么保证：报告里不写“能省 X% / 能涨 X 单”，只给区间 + 依据（单价表/案例）并注明“估算，因人而异”）

**本单加严禁区**
- 禁止不承诺收益数字（不写“能省 30%”）
- 禁止“最/第一”等极限词
- 禁止采集企业隐私数据

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/31/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-31","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/31` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/31/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
