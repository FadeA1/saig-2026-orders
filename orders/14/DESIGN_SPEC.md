# #14 互评与信用规则 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **ledger-room**（Dense comparison with a stable key）。

## 1. 风格定位

- 风格 id：`ledger-room`（库内 workspace / 工作区 家族）
- 名称：Dense comparison with a stable key
- 库内一句话：**Dense comparison with a stable key**
- 形状：matrix　导航：bar　动效：dock
- 开场（opening）：Darken row names. Align units and values. Tint selection. Filter by heading.
- 转折（turn）：Pin names. Update rows and totals together. Show denominators. Separate zero from missing.
- 手机（phone）：Lead with the key pair. Keep names visible and the full table available.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Credit score ledger, dense comparison of transactions and ratings" --from ledger-room --start`
- 为什么配这单：信用分=大量记录里看规律：200 条记录表格 + 公式 + 刷分样本

## 2. 色彩与字体

- 色板：纸灰 #f2f1ed + 信用蓝 #2b6cb0 + 刷分红
- 字体：等宽数字 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Darken row names. Align units and values. Tint selection. Filter by heading.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Pin names. Update rows and totals together. Show denominators. Separate zero from missing.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Lead with the key pair. Keep names visible and the full table available.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 信用分公式一页（可手算复现）
2. 3 种刷分模式样本集 + 判定依据展示
3. 履约率/信用分排行榜（公开规则）
4. 200 条模拟订单生成器（可复现种子）

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
