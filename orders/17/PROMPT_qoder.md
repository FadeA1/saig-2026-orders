# #17 扫码点单智能体 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/17/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#17「扫码点单智能体」**（A 级 · 80 分，T03 小店与本地生活）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：高峰期店里只有两三个人，点单、收银、出单都忙不过来。

**素材来源**：不提供素材。菜单和价格自己拟一份示例（可到店或看公开点评页参考），店主后台能改就行。

**要做什么（照做，一条不漏）**
1. 顾客微信扫码，问菜单、听推荐、下单（堂食或打包）
2. 订单自动发给后厨（打印或消息）
3. 店主在后台改菜单和价格、标记售罄

**硬性验收（必须全部做到，我逐条验）**
1. 从扫码到后厨收单 ≤1 分钟（30 分）— 验法：掐表：从扫码到后厨端出现订单是否 ≤1 分钟
2. 下单金额和菜单价格完全一致（25 分）— 验法：对着菜单价目表逐项核对下单金额是否完全一致
3. 售罄、改价即时生效（20 分）— 验法：后台标售罄或改价，前台刷新看是否立刻变
4. 老人也会用（15 分）— 验法：用大字号大按钮走一遍下单，看是否 3 步内能完成
5. 说明完整（10 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 无额外提醒，按验收表做全

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**catalogue** — Archive by a meaningful key
- 为什么：扫码点单=按品类索引的菜单牌：面 / 小菜 / 饮品分区，大字大图，先看菜再点
- 色：面汤暖黄 #f6e7c8 + 酱红 #9c2b1f + 木色
- 字：粗黑体标题 + 楷体点缀
- 布局骨架：开场—Put name and scope on a narrow spine. Size by scale or importance.；转折—Move scope with its group. Show work whole. Restore selection on return.；手机—Stagger unequal columns. Keep source order and choice.
- 验收做全后的升级：1) 菜品售罄/改价即时同步（后台改前台立刻变）；2) 订单状态机 待接单→制作→可取（后厨端消息）；3) 扫码入口用二维码 + 短链页；4) 老人模式：大按钮大字号
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Menu catalogue ordering by category, scan to order dishes" --from catalogue --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成“今日推荐”文案
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 不写“最正宗”“第一”等极限词，不写功效类说法（怎么保证：文案走禁用词表（最/第一/最正宗/最好吃/全网最低/疗效/功效），服务端保存前过一遍、redcheck 再扫一遍）

**本单加严禁区**
- 禁止“最正宗/第一/最好吃”等极限词与功效说法
- 禁止接真实支付（只演示下单，不收款）
- 禁止出现真实商家信息以外的虚构隐私

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/17/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-17","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥7 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 5 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/17` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/17/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
