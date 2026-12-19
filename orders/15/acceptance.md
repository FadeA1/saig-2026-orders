# #15 需求匹配：派给最合适的几个豚豚 · 验收用例

- 发单方：武汉市青年卡 · 豚豚　导师席：T02 智能体 A2A 协同　难度：B · 60 分　截止：12.19（周六）18:00
- 交付物：可运行演示；现场演示 5 分钟＋5 张关键截图
- 部署：**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）
- 红线（碰一条 0 分）：
  - 不使用任何真实学生信息

## 验收用例（逐条打勾，现场照这个演）

| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |
|---|---|---|---|---|---|
| 1 | 导师现场发 10 条求助，平均 3 轮内有人接 | 35 | 连发 10 条求助，数每条在第几轮有人接，平均 ≤3 轮 | 01 主界面 | 脚本 3 条 |
| 2 | 每轮不超过 3 人 | 25 | 发一条求助，看一轮实际问了几个豚豚 ≤3 | 02 核心操作 | 脚本 2 条 |
| 3 | 排序理由可读 | 20 | 看候选人列表，每条「为什么排这个位置」是不是人话 | 03 结果 / 记录 | 脚本 2 条 |
| 4 | 说明完整 | 20 | 看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全 | 04 手机端 / 细节 | 自查 |
| — | **合计** | **100** | | | |

## 背景（手册原文）

一条求助群发给所有人会变成骚扰，要先派给最可能接的几个人。

## 素材来源（手册原文）

不提供素材。自己虚构同学和求助数据；验收时导师现场发求助。

## 要做什么（手册原文，一条不漏）

1. 按距离、空闲时间、意愿、信用给候选人排序
2. 每次最多问 3 个豚豚，没人接再扩大
3. 解释为什么选了这几个人

## 红线自查

- [ ] 不使用任何真实学生信息
      - 怎么保证：seed 用确定性虚构生成器（徐/林/周…+ 化名楼栋 + 虚拟编号）；redcheck 扫 11 位手机号；表单不设学号/证号字段

## 本单特有交付

- `code/` 可运行（`node server.mjs` → http://127.0.0.1:8787）
- `selftest/` 自测脚本与输出（通过率 X/Y）
- `README.md` 一页说明（用了什么模型、许可证、自测结果、硬件环境）
- `evidence/01..05.png` 五张关键截图（对应上表 5 条验收）
- 本单文档：`docs/匹配打分规则.md`

## 本单文件一览（都在 `orders/15/`）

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
② 完成：WorkBuddy（代 Qoder 国内版 · Qwen4-Max 口径）· 2026-12-19 06:22 · server.mjs + lib/seed|match.mjs + public/index.html + package.json + test 10 条全过 + docs/匹配打分规则.md + README + 5 图 + redcheck 0 命中 + 已发布 https://tuntu-match.app.workbuddy.host/?sharecode=V63F6S5LBQ
③ 完成：（dsh 验证后填）
④ 完成：Qoder 国内版（优化棒）· 2026-12-19 10:25 · 产出文件：code/server.mjs（自动匹配/换时段重发/记录导出接口 + 问尽状态落盘修复）+ code/public/index.html（roster 精修：候选 12 位做全与筛选、矩阵行详情、自动匹配过程日志、批量达标判定与行跳转、复制/导出、两段式重置）+ code/lib/seed.mjs + code/test/acceptance.test.mjs（14/14 全过）+ docs/匹配打分规则.md + README.md + selftest/run.log + selftest/shoot15.mjs|contrast15.mjs + evidence/01..05.png 刷新 · redcheck --strict 0 命中 · 对比度 AA 0 违例 · 手机端 390px 无溢出 · 外网重发待 WorkBuddy「应用发布」通道（本会话无该工具，旧链接仍在线）
⑤ 完成：（WorkBuddy 收尾后填）
⑥ 完成：Qoder 国内版（版本+主题棒）· 2026-12-19 10:27 · 产出文件：code/server.mjs（data/versions/ 自动快照保留 20 版 + /api/version/save|restore|get，回滚前自动存档）+ code/public/index.html（数据版本卡片：留一版/查看/两步回滚；明暗主题三态循环 light→dark→auto，localStorage 持久化 + 防闪烁 + 系统偏好监听，深色色板同族派生）+ code/lib/seed.mjs + code/test/acceptance.test.mjs（16/16 全过，新增 U5 版本 U6 主题）+ docs/匹配打分规则.md + README.md + selftest/run.log + selftest/versions15.mjs 新增 + shoot15/contrast15 更新 + evidence/01..05.png 刷新（04 为深色主题）· redcheck --strict 0 命中 · 明/暗 × 桌面/手机对比度 AA 0 违例 · 手机端 390px 无溢出 · 版本存档/查看/两步回滚 + 主题三态 UI 实测通过 · 外网重发待 WorkBuddy「应用发布」通道（旧链接仍在线但为旧版）

## 本单派活

- 负责：Qoder 国内版 · Qwen4-Max（见 PROMPT_qoder.md）
- 备注：基于 #11 增量：排序理由 + 最多问 3 个
