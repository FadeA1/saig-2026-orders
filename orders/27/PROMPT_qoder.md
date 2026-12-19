# #27 物料清单和报价自动核算 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/27/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#27「物料清单和报价自动核算」**（A 级 · 80 分，T05 活动与空间布置）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：报价单手工算，常出现小写和大写金额对不上、漏项。

**素材来源**：不提供素材。自己拟一份示例报价单和价格表。

**要做什么（照做，一条不漏）**
1. 从清单算面积、数量、单价、税点、合计
2. 自动核对大写金额
3. 对照点位清单提示漏项

**硬性验收（必须全部做到，我逐条验）**
1. 合计和税点算对（35 分）— 验法：手算一遍合计与税点，与工具结果比对
2. 大小写金额一致（20 分）— 验法：逐项核对大写金额与小写金额是否一致
3. 导师现场改出 5 处错漏，能找出 ≥4 处（25 分）— 验法：导师现场在清单里改 5 处错漏，数工具检出 ≥4 处
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 报价单手工算最容易错：合计、税点、大写金额三处都要有单元测试；导师改 5 处错漏要能检出 ≥4 处。
- 大小写金额用「人民币大写」转换函数，正反都能对。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**folio** — Document with aligned facts
- 为什么：报价核算=单据：行项对齐，合计大写显眼
- 色：报价白 #fbfaf6 + 蜂鸟蓝 #2b6cb0 + 警示红
- 字：等宽数字 + 宋体
- 布局骨架：开场—Inset one broad document. Align result with source and action.；转折—Briefly highlight changed sources. Pair open issues and fixes with the result.；手机—Cut margins first. Wrap values with units. Follow evidence with action.
- 验收做全后的升级：1) 面积/数量/单价/税点/合计自动算；2) 大小写金额正反转换校验；3) 对照点位清单提示漏项；4) 导师改 5 处错漏能检出 ≥4 处
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Quotation document with aligned facts, invoices and totals" --from folio --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关把模糊描述转成清单项（本地解析回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 历史报价单不外传（怎么保证：报价数据只读本地示例文件，不提供上传/导出到外部；页面注明“示例数据，仅本工具内使用”）

**本单加严禁区**
- 禁止历史报价单外传（只读本地示例，不导出给第三方）
- 禁止“最低价/最便宜”等极限词
- 禁止编造价格依据

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/27/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-27","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/27` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/27/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
