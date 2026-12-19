# #18 店主语音记账和备料建议 · 验收用例

- 发单方：陶仙居鱼籽炸酱面　导师席：T03 小店与本地生活　难度：B · 60 分　截止：12.19（周六）18:00
- 交付物：可用的小程序或网页；现场演示 5 分钟＋5 张关键截图
- 部署：**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）
- 红线（碰一条 0 分）：
  - 账目数据只存在店主自己的账户

## 验收用例（逐条打勾，现场照这个演）

| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |
|---|---|---|---|---|---|
| 1 | 10 句语音记账准确 ≥9 句 | 40 | 现场说 10 句（含金额/品名），数记账对了 9 句以上 | 01 主界面 | 脚本 3 条 |
| 2 | 日报周报正确 | 25 | 对账核日报/周报的金额与笔数是否正确 | 02 核心操作 | 脚本 2 条 |
| 3 | 备料建议说得出理由 | 20 | 看建议是否带「因为昨天卖了多少/还剩多少」这类依据 | 03 结果 / 记录 | 脚本 2 条 |
| 4 | 说明完整 | 15 | 看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全 | 04 手机端 / 细节 | 自查 |
| — | **合计** | **100** | | | |

## 背景（手册原文）

老板收工后没精力记账，第二天备多少料全凭感觉。

## 素材来源（手册原文）

不提供素材。自己生成 30 天模拟流水。

## 要做什么（手册原文，一条不漏）

1. 店主用语音说当天卖了什么、进了什么货
2. 自动记账、出日报和周报
3. 按销量和天气给第二天备料建议

## 红线自查

- [x] 账目数据只存在店主自己的账户
      - 怎么保证：账本只写本机 data/db.json（DB_PATH 可覆盖），按店主单账户存储；无导出/下载/同步接口；server 不引 http(s) 客户端、不调 fetch；页面无任何外链；kit 已剔除网关地址字面量；redcheck 外网 URL 正则 0 命中；测试 A4-2 守住

## 本单特有交付

- `code/` 可运行（`node server.mjs` → http://127.0.0.1:8787）
- `selftest/` 自测脚本与输出（通过率 X/Y）
- `README.md` 一页说明（用了什么模型、许可证、自测结果、硬件环境）
- `evidence/01..05.png` 五张关键截图（对应上表 5 条验收）

## 本单文件一览（都在 `orders/18/`）

| 文件 | 给谁 | 用途 |
|---|---|---|
| `acceptance.md` | 全员 | 验收表 + 红线 + 接力口令（唯一权威，不许改） |
| `PROMPT_main.md` | Qoder | 正面提示词：做什么、怎么做好、往哪儿升级 |
| `PROMPT_negative.md` | Qoder | 反面约束：红线禁区 + 通用禁令（贴完正面必须接这段） |
| `PROMPT_qoder.md` | Qoder | 合并版，整段粘贴一次到位（= main + 设计 + API + negative + 复检） |
| `DESIGN_SPEC.md` | Qoder | 本单独有 UI 风格规格（风格 id、布局骨架、色彩、页面） |
| `API_PLAN.md` | Qoder | 可选在线能力接入方案（无 Key 自动降级，绝不泄露 Key） |
| `TEST_PLAN.md` | dsh / 复检 | 测试用例映射 + 红线自检 + 手工复检步骤 |
| `redcheck.mjs` | 全员 | `node redcheck.mjs` 扫红线词/占位/外链，命中就修 |

## 接力口令（每棒做完在下面加一行，下一棒先看这里）

① 完成：WorkBuddy · 2026-12-19 05:00 · 拆包：acceptance.md + PROMPT_main/negative/qoder + DESIGN_SPEC + API_PLAN + TEST_PLAN + redcheck.mjs
② 完成：WorkBuddy（代 Qoder 国际版 · Qwen4-Max 口径）· 2026-12-19 08:26 · server.mjs + lib/ledger|seed.mjs + public/index.html（track 风格：主帧+30 天时间带+账本/周报/备料+10 句回放）+ package.json + test 15 条全过 + docs/语音记账与备料规则.md + README + 7 图 + redcheck 0 命中 + impeccable 0 + 已发布 https://voice-ledger-31611.app.workbuddy.host/?sharecode=CBMO35SAT4
③ 完成：（dsh 验证后填）
④ 完成：Qoder 国内版（优化棒）· 2026-12-19 11:35 · 产出文件：code/public/index.html（账房纸感 track 强化：话筒三态+实时回显、金额飞入+数字滚动+「已记」红章、播放头滑动带旗标、建议逐条浮现、设置小齿轮浮层：明暗主题三态/朗读回执/动效开关/在线解析开关、经营建议卡、收工一键结账、记完可撤销、打字实时预览）+ code/lib/ledger.mjs（bizAdvice）+ code/server.mjs（/api/parse 只解析不落账；在线解析经 kit 回环转发、采信前服务端校验；llmReady）+ code/test/acceptance.test.mjs（19/19 全过，新增 U1–U4；A4-2 修订为「只许回环 host」并写明理由）+ docs/语音记账与备料规则.md + docs/UI设计提示词.md（本棒正/反提示词）+ README.md + selftest/run.log + selftest/shoot18.mjs|contrast18.mjs + evidence/01..07.png 刷新 · redcheck --strict 0 命中 · 明/暗×桌面/手机对比度 AA 0 违例 · 手机端 390px 无溢出 · 无头 Edge 真实操作全通（记账/撤销/换天/重算/回放 10/10/设置/收工）· 外网重发待 WorkBuddy「应用发布」通道（旧链接仍在线但为旧版）
⑤ 完成：（WorkBuddy 收尾后填）

## 本单派活

- 负责：Qoder 国际版 · Qwen4-Max（见 PROMPT_qoder.md）
- 备注：语音记账，B 级；语音可用文本+语音输入降级
