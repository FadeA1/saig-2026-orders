# #29 设计稿一键出印刷文件 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/29/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#29「设计稿一键出印刷文件」**（B 级 · 60 分，T05 活动与空间布置）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：设计稿转印刷文件，加出血、改尺寸、标材质，很费人。

**素材来源**：不提供素材。自己准备 10 个示例设计稿和尺寸表。

**要做什么（照做，一条不漏）**
1. 输入设计稿和尺寸表
2. 自动出带出血、裁切线、材质标注的 PDF
3. 按物料编号命名文件

**硬性验收（必须全部做到，我逐条验）**
1. 10 个文件尺寸和出血正确（40 分）— 验法：导 10 个文件逐个核尺寸与出血是否都对
2. 标注和命名正确（25 分）— 验法：看文件名与页面标注规格是否一一对得上
3. 图片分辨率够印（15 分）— 验法：看导出图 DPI 与像素是否达到印刷要求
4. 说明完整（20 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 一键出 10 个印刷文件：尺寸、出血、分辨率、命名规则都要对；PDF 用零依赖方式生成（手写 PDF 或 SVG→打印页），不许装 npm 包。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**worktop** — Tools at the working edge
- 为什么：出印刷文件=工作台：文件列表在边，参数面板在侧，预览居中
- 色：印刷青 #1f7a8c + 纸白 #f8f7f3 + 裁切线红
- 字：等宽数字 + 黑体
- 布局骨架：开场—Fill the screen with the work. Align tools left. Mark selection in place and in text.；转折—Open tools at the selection. Hold work still. Preview with undo. Return focus on close.；手机—Keep preview over tools. Offer buttons for gestures. Allow for the keyboard.
- 验收做全后的升级：1) 10 个文件尺寸/出血/分辨率校验表；2) 零依赖生成 PDF（手写 PDF 1.4 结构）；3) 命名规则检查（规格_尺寸_版本）；4) 一键校验 10 个文件
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Print files worktop, tools at the working edge, parameters panel" --from worktop --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 纯本地生成；不调外网
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 设计稿不外传（怎么保证：设计稿只在本地读取与生成，不调任何上传/云端接口；页面标注“本地处理，不上传”）

**本单加严禁区**
- 禁止设计稿外传（不提供上传他方服务器）
- 禁止用他人版权字体/图片
- 禁止宣称“印刷厂成品保证”

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/29/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-29","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`、`docs/印刷规格表.md`（10 个文件的尺寸、出血、分辨率、命名规则）

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/29` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/29/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
