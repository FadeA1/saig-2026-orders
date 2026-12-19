# #31 企业 AI 转型快速诊断 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **instrument**（One outcome leads to a demo）。

## 1. 风格定位

- 风格 id：`instrument`（库内 signal / 信号 家族）
- 名称：One outcome leads to a demo
- 库内一句话：**One outcome leads to a demo**
- 形状：cap　导航：inset　动效：draw
- 开场（opening）：Set one result under a short name. Defer the demo.
- 转折（turn）：Trace input to result. Explain the change and one limit at reading size.
- 手机（phone）：Pair name and result above the controls.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Diagnosis report, one outcome leads to a demo of the business" --from instrument --start`
- 为什么配这单：转型诊断=一份报告：结论先出，论据在后

## 2. 色彩与字体

- 色板：深蓝 #102a43 + 仪表青 #38b2ac + 白
- 字体：等宽数字 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Set one result under a short name. Defer the demo.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Trace input to result. Explain the change and one limit at reading size.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Pair name and result above the controls.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 问卷 → 20 分钟出报告
2. 建议带动作/负责人/时间（可落地）
3. 价格区间带依据（案例/单价表）
4. 报告可导出

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
