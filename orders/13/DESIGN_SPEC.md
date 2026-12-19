# #13 互助单担保结算（沙盒） · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **distribution**（Claims on a shared amount）。

## 1. 风格定位

- 风格 id：`distribution`（库内 operations / 运营 家族）
- 名称：Claims on a shared amount
- 库内一句话：**Claims on a shared amount**
- 形状：lane　导航：within　动效：dock
- 开场（opening）：Set remaining capacity in a solid margin. Contrast claims beside it. Include units per row.
- 转折（turn）：Preview both sides. Name conflicts. Restore the last valid value on cancel.
- 手机（phone）：Hold one total above the claim. Group destination, quantity and effect.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Escrow balance allocation, payouts ledger reconcile of shared amount" --from distribution --start`
- 为什么配这单：担保结算=同一笔钱分到几个桶：冻结/放款/退回/争议四桶看板

## 2. 色彩与字体

- 色板：象牙 #faf7f2 + 担保金 #b7791f + 状态色
- 字体：思源黑体 + 等宽金额
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Set remaining capacity in a solid margin. Contrast claims beside it. Include units per row.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Preview both sides. Name conflicts. Restore the last valid value on cancel.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Hold one total above the claim. Group destination, quantity and effect.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 四态状态流转图（SVG 手绘）
2. 每单流水时间线（时间/金额/原因/操作人）
3. 超时没接单自动退回（可看到超时计时）
4. 争议单转人工，人工可裁决

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
