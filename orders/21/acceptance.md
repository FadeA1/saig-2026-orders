# #21 老顾客复购助手 · 验收用例

- 发单方：陶仙居鱼籽炸酱面　导师席：T03 小店与本地生活　难度：B · 60 分　截止：12.19（周六）18:00
- 交付物：可用小程序或网页；现场演示 5 分钟＋5 张关键截图
- 部署：**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）
- 红线（碰一条 0 分）：
  - 未经顾客同意不发任何消息

## 验收用例（逐条打勾，现场照这个演）

| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |
|---|---|---|---|---|---|
| 1 | 入会和退订都一步完成 | 35 | 入会点一次、退订点一次，各看是否一步到位 | 01 主界面 | 脚本 3 条 |
| 2 | 积分和券核销正确 | 30 | 用一张券、扣一次积分，看余额与券状态变化对不对 | 02 核心操作 | 脚本 3 条 |
| 3 | 复购率统计正确 | 20 | 手算一遍复购率与页面数比对 | 03 结果 / 记录 | 脚本 2 条 |
| 4 | 说明完整 | 15 | 看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全 | 04 手机端 / 细节 | 自查 |
| — | **合计** | **100** | | | |

## 背景（手册原文）

街坊熟客多，想让他们常回来。

## 素材来源（手册原文）

不提供素材。自己生成模拟会员数据。

## 要做什么（手册原文，一条不漏）

1. 顾客自愿加入会员，积分、生日券
2. 按顾客同意的方式发到店提醒，随时可退订
3. 店主看得到复购率

## 红线自查

- [x] 未经顾客同意不发任何消息
      - 怎么保证：入会默认不勾选同意（`join()` 只有 `remind === true` 才 `prefs.ok = true`，否则 false）；`notify()` 必过 `canNotify()` 否则 403；种子队列 6 条收件人全部 `prefs.ok === true`；`sendMessage()` 发送前再校验 `canNotify()` + 渠道一致（`q.channel === m.prefs.channel`），退订即 `cancelled` 且再发 409；源码仅一个 `sendMessage`、`outbox.push(` 仅 2 处、路由表仅 7 条无群发；测试 B1 / B2 / B3 逐项断言；`node redcheck.mjs --strict` 对「批量群发类标识 / 11 位手机号 / 绝对化与医疗保健类词」0 命中

## 本单特有交付

- `code/` 可运行（`node server.mjs` → http://127.0.0.1:8787）
- `selftest/` 自测脚本与输出（通过率 X/Y）
- `README.md` 一页说明（用了什么模型、许可证、自测结果、硬件环境）
- `evidence/01..05.png` 五张关键截图（对应上表 5 条验收）

## 本单文件一览（都在 `orders/21/`）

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
② 完成：WorkBuddy（代 Qoder 国际版 · Qwen4-Max 口径）· 2026-12-19 10:15 · code/server.mjs + code/lib/data.mjs（19 位虚构街坊 / 68 条到店 / 22 张券 / 6 条提醒队列 / join·subscribe·unsubscribe·redeem·useCoupon·notify·sendMessage / canNotify 两处（notify + sendMessage）/ windowStats 复购率 7 ÷ 14 = 50.0%、前 30 天 35.7%、+14.3pt / 近 30 天到店 44 人次）+ code/public/index.html（directory 风格：左名录索引 + 右会员记录 + 统计带 + 待发送队列 + 操作日志 + 手机端分两屏）+ code/package.json + test 13 条全过（13/13）+ docs/会员与复购规则.md + README + evidence 7 图 + redcheck 0 命中 + impeccable 0 + 已发布 https://repeat-customer.app.workbuddy.host/?sharecode=CGRTJEKQ6D
③ 完成：（dsh 验证后填）
④ 完成：（Qoder 回修后填）
⑤ 完成：（WorkBuddy 收尾后填）

## 本单派活

- 负责：Qoder 国际版 · Qwen4-Max（见 PROMPT_qoder.md）
- 备注：B 级，复购助手
