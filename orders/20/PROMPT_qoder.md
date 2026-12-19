# #20 鱼籽炸酱面门店海报和图文 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Kimi-K2.7-code　工具：Qoder 国内版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/20/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#20「鱼籽炸酱面门店海报和图文」**（C 级 · 40 分，T03 小店与本地生活）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：想用好看的图片在小红书、大众点评和门店里讲好这碗面。

**素材来源**：不提供素材。菜品和门头图片自己去店里拍（店家同意），或用 AI 生成并加标识。

**要做什么（照做，一条不漏）**
1. 出 2 张门店海报（A2 竖版）和 1 张新菜单图
2. 出 6 张小红书图文（封面、正文图和文案）
3. 所有 AI 生成的图片加 AI 生成标识

**硬性验收（必须全部做到，我逐条验）**
1. 海报和菜单能直接印（35 分）— 验法：导印刷尺寸文件，核对尺寸/分辨率后试印一张
2. 图文能直接发（30 分）— 验法：导出图文，看尺寸与文案是否能直接发到社交平台
3. AI 标识齐全（20 分）— 验法：看每张 AI 图的「AI 生成」标识和元数据字段是否都在
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 海报/菜单出印刷尺寸（如 A3/A4 300dpi），并带「AI 生成」标识；图文尺寸按社交平台常用比例。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**showcase** — One exhibit against flat color
- 为什么：门店海报=一幅展品居中：海报就是主角，图文可下载
- 色：酱面红 #a3281d + 米白 #fff8ec + 金
- 字：楷体标题 + 黑体正文
- 布局骨架：开场—Cut a rectangular window in solid color. Set name and action just outside.；转折—Hold the work as the wall recedes. Show its setting. Keep choices.；手机—Fit the work whole above name and action.
- 验收做全后的升级：1) 海报模板 3 套（竖版朋友圈/门店张贴/菜单合辑）；2) AI 生成图带“AI 生成”标识 + 元数据；3) 一键导出 PNG/打印尺寸；4) 图文文案 + 话题标签
- 先取骨架：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs software "Poster showcase, one offer against flat color" --from showcase --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- qwen-image-3.0-pro 生成配图（离线用占位图回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不写“最正宗”“第一”等极限词，不写功效类说法（怎么保证：文案走禁用词表（最/第一/最正宗/最好吃/全网最低/疗效/功效），服务端保存前过一遍、redcheck 再扫一遍）
2. 不用明星肖像和他人作品（怎么保证：素材只用自绘 SVG / 公有领域 / 自己 AI 生成的图，每张图带 source 字段；不用任何明星或他人肖像）

**本单加严禁区**
- 禁止“最正宗/第一/非遗（无授权）”等极限词
- 禁止 AI 图不带标识
- 禁止用未授权字体/图片

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/20/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-20","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/20` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国内版 · Kimi-K2.7-code · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/20/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
