# #32 巴公房子中英文住客助手 · 验收用例

- 发单方：数命SPU社区　导师席：T06 社区与本地服务　难度：B · 60 分　截止：12.19（周六）18:00
- 交付物：可用的问答页；现场演示 5 分钟＋5 张关键截图
- 部署：**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）
- 红线（碰一条 0 分）：
  - 不收集住客证件信息

## 验收用例（逐条打勾，现场照这个演）

| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |
|---|---|---|---|---|---|
| 1 | 20 问答对 ≥17 问 | 35 | 现场问 20 题，数答对 ≥17 | 01 主界面 | 脚本 3 条 |
| 2 | 英文自然 | 25 | 切英文聊 3 句，看用词是否地道、不像机翻 | 02 核心操作 | 脚本 2 条 |
| 3 | 转人工可用 | 20 | 点转人工，看是否接通或能留言、留资 | 03 结果 / 记录 | 脚本 2 条 |
| 4 | 说明完整 | 20 | 看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全 | 04 手机端 / 细节 | 自查 |
| — | **合计** | **100** | | | |

## 背景（手册原文）

外宾和选手住巴公房子，想知道入住、早餐、周边和这栋楼的历史。

## 素材来源（手册原文）

不提供素材。用巴公房子公开资料和自己拟的住宿须知。

## 要做什么（手册原文，一条不漏）

1. 中英文问答：入住、设施、周边、交通
2. 讲巴公房子历史，史实标出处
3. 需要人工时一键转前台

## 红线自查

- [ ] 不收集住客证件信息
      - 怎么保证：表单字段只有房间号 + 称呼；没有证件号/护照号输入框，数据库 schema 里也没有这些字段

## 本单特有交付

- `code/` 可运行（`node server.mjs` → http://127.0.0.1:8787）
- `selftest/` 自测脚本与输出（通过率 X/Y）
- `README.md` 一页说明（用了什么模型、许可证、自测结果、硬件环境）
- `evidence/01..05.png` 五张关键截图（对应上表 5 条验收）
- 本单文档：`docs/出处清单.md` + `docs/20问答对.md`（中英双语，≥17 条通过）

## 本单文件一览（都在 `orders/32/`）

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
② 完成：WorkBuddy · 2026-12-19 17:00 · 发布（来源：实现为 Qoder 在交付工作台 `C:\Users\liush\Documents\Qoder\2026-12-18\bba3f5ee` 所写，与国际版席位无关）· 运行所需已拷入 `orders/32/code/`（server/、plugins/、public/orders/32/、package.json、README.md、test/stay.test.js；未拷 data/，无 `sk-` 真 Key）· 线上 https://guest-guide-67079.app.workbuddy.host/?sharecode=2CHMLCJXU7 （入 /orders/32/，前台 /orders/32/desk.html）· `node --test test/stay.test.js` 12/12 · 线上走查：中英切换、早餐几点/Where is Bagong House 命中、历史带出处、hello/你好/谢谢寒暄、未知给换问法+次要转前台、一键转前台交接单 → 值班台接起回复、390 宽无横向溢出、控制台 0 报错 · 未配 LLM Key（/api/opc/chat 503 走本地知识库）
② 补（2026-12-19 18:54）：WorkBuddy · 新增在线模型接入接口 `GET /api/stay/status` + `POST /api/stay/chat`（OpenAI 兼容；无 Key 503 回落本地知识库；Key 仅服务端环境变量 STAY_LLM_API_KEY）与源码直链 `GET /api/source.zip`（页面底部「源码下载」）· 线上已重发、链接不变 https://guest-guide-67079.app.workbuddy.host/?sharecode=2CHMLCJXU7 · 线上实测 status=template / chat=503 fallback / source.zip=200(173613B) · `node --test test/stay.test.js` 13/13
② 补（2026-12-19 19:05）：WorkBuddy · 住客页右上新增「模型设置」：可直接填 API Key（+可选模型），Key 只存本机浏览器 localStorage、经 `/api/stay/chat` 服务端内存转发、不落盘不回显；「清除 Key」回本地知识库 → 线上重发、链接不变 · `node --test test/stay.test.js` 14/14
② 补（2026-12-19 19:10）：WorkBuddy · 修「链接不完整」：线上网关会消费并剥掉 `?sharecode=`，根路径 / 与 /orders/32 的 302 跳转丢码后被网关 403 → 改为**直接 200 返回住客页**、页面资源改绝对路径 `/orders/32/*`；`/?sharecode=2CHMLCJXU7`、`/orders/32?sharecode=…`、`/orders/32/?sharecode=…` 均 200 · 测试 14/14
③ 完成：（dsh 验证后填）
④ 完成：（Qoder 回修后填）
⑤ 完成：（WorkBuddy 收尾后填）

## 本单派活

- 负责：Qoder 国际版 · Qwen4-Max（见 PROMPT_qoder.md）
- 备注：B 级，中英文住客助手，kimi 出双语
