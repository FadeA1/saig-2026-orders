# #18 店主语音记账和备料建议 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/18/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#18「店主语音记账和备料建议」**（B 级 · 60 分，T03 小店与本地生活）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：老板收工后没精力记账，第二天备多少料全凭感觉。

**素材来源**：不提供素材。自己生成 30 天模拟流水。

**要做什么（照做，一条不漏）**
1. 店主用语音说当天卖了什么、进了什么货
2. 自动记账、出日报和周报
3. 按销量和天气给第二天备料建议

**硬性验收（必须全部做到，我逐条验）**
1. 10 句语音记账准确 ≥9 句（40 分）— 验法：现场说 10 句（含金额/品名），数记账对了 9 句以上
2. 日报周报正确（25 分）— 验法：对账核日报/周报的金额与笔数是否正确
3. 备料建议说得出理由（20 分）— 验法：看建议是否带「因为昨天卖了多少/还剩多少」这类依据
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 语音用浏览器原生语音识别（`webkitSpeechRecognition`）或「文本输入 + 语音朗读」降级；两条路都要能走通，不能只能一条。

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**track** — Playhead across a sequence
- 为什么：语音记账=一条时间轴：说一句话，时间轴上滚出识别到的金额与品名，日/周报像账本页
- 色：账本米 #f7f3e8 + 墨绿 #2f5d50 + 红线
- 字：等宽数字 + 宋体
- 布局骨架：开场—Enlarge one frame over a low strip. Defer time marks to playback.；转折—Open paused at the chosen instant. Offer seeking and the full result.；手机—Keep the frame large above seeking and time marks.
- 验收做全后的升级：1) 语音输入（webkitSpeechRecognition）+ 文本回退双通道；2) 识别金额/品名并高亮；3) 备料建议带理由（为什么建议多备）；4) 日/周报自动汇总
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Voice bookkeeping, playhead across a sequence of transcribed expenses" --from track --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关把口语文本解析成结构化账目（离线用正则回退）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 账目数据只存在店主自己的账户（怎么保证：账本只写本机 data/db.json，按店主单账户存储；不提供对外导出接口，无任何外发请求）

**本单加严禁区**
- 禁止收集顾客个人信息
- 禁止接真实支付/收款账户
- 禁止语音数据上传外部服务器（声明本地处理）

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/18/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-18","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/18` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/18/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
