# #21 老顾客复购助手 · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）

模型：Qwen4-Max　工具：Qoder 国际版　状态：可直接开工

---

## 一、正面任务（做什么）

你要在 `orders/21/code/` 里做一个**零依赖 Node（≥18）**单页应用，完成 SAIG 比赛订单 **#21「老顾客复购助手」**（B 级 · 60 分，T03 小店与本地生活）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；一个 `server.mjs` 起在 127.0.0.1:8787，且必须监听 `process.env.PORT` 并绑定 0.0.0.0。

**背景（手册原话）**：街坊熟客多，想让他们常回来。

**素材来源**：不提供素材。自己生成模拟会员数据。

**要做什么（照做，一条不漏）**
1. 顾客自愿加入会员，积分、生日券
2. 按顾客同意的方式发到店提醒，随时可退订
3. 店主看得到复购率

**硬性验收（必须全部做到，我逐条验）**
1. 入会和退订都一步完成（35 分）— 验法：入会点一次、退订点一次，各看是否一步到位
2. 积分和券核销正确（30 分）— 验法：用一张券、扣一次积分，看余额与券状态变化对不对
3. 复购率统计正确（20 分）— 验法：手算一遍复购率与页面数比对
4. 说明完整（15 分）— 验法：看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全

**本单特别注意**
- 无额外提醒，按验收表做全

## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）

- 风格：**directory** — Index beside a record
- 为什么：复购助手=会员名录：左边名单索引（谁多久没来、谁快沉默），右边选中会员的券与核销记录
- 色：会员折扣绿 #2f855a + 奶油 #fffbeb + 灰
- 字：等宽数字 + 黑体
- 布局骨架：开场—Align record title and index rows. Mark selection in text and color.；转折—Switch in place. Keep search and scroll. On removal focus the next record. Offer undo.；手机—Separate list and detail. On return restore filter, scroll, choice and focus.
- 验收做全后的升级：1) 入会/退订一步完成；2) 积分与券核销（前后端对账）；3) 复购率统计（图表 + 数字）；4) 沉默顾客提醒（7 天未来）
- 先取骨架：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Customer list with records beside index, repeat orders and coupons" --from directory --start`；文案用 `taste-copywriting`；交稿前 `impeccable` audit/critique 扫反模式（技能已装，要点名才会用）

## 三、可选在线能力（详见 API_PLAN.md）

- 可选：网关生成召回文案（不得发真实短信）
- 原则：**默认离线模板全流程可用**；设了 `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。

## 四、反面约束（硬约束，违反先改再继续）

**红线（碰一条整单 0 分）**
1. 未经顾客同意不发任何消息（怎么保证：所有对外动作（发券/提醒/消息）先入“待发送”队列，必须顾客在页面点“同意接收”才变为已发送；无自动发送、无默认勾选同意）

**本单加严禁区**
- 禁止未经同意发送消息
- 禁止采集真实手机号（用虚构编号）
- 禁止“最/第一”等极限词

**通用禁令**
- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）
- 不装 npm 包、不引 CDN/外链字体图片；断网可跑
- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）
- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”
- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”
- 不改 `acceptance.md` 验收表；只写 `orders/21/`；不删文件
- 不泄露 Key（不写源码/前端/日志/db.json/README）
- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹
- 校验服务端也做（不许只前端藏）
- 测试没跑不许说通过；不许改测试迁就代码

## 五、交付与收尾

**必须产出**
- `code/`：`server.mjs` + `public/`（手写 HTML/CSS/JS）+ `lib/seed.mjs` + `code/data/db.json`（首次运行自动建）
- `code/package.json`：`{"name":"saig-21","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}`，**无 dependencies**
- `code/test/acceptance.test.mjs`：node:test ≥6 条，覆盖验收表每条 + 边界
- `selftest/run.log`（真实跑的输出）、`README.md`（一页说明）、`evidence/01..05.png`

**完成标准（我按这个验收）**
- node server.mjs 能起，验收表 4 条逐条点得通
- `cd code && node --test` 全过，贴通过率到 `selftest/run.log`
- 在 `orders/21` 下 `node redcheck.mjs` → 0 命中
- 在 `acceptance.md` 顶部「② 完成」填：`Qoder 国际版 · Qwen4-Max · <时间> · 产出文件：...`
- 只做本单，不顺手做别的单；不改验收表内容
- 功能做全后有余力再做升级点（升级不得碰红线）

**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 `orders/21/`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。
