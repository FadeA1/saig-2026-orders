# #05 异常聚集识别 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **spectrum**（Shift in color, light or time）。

## 1. 风格定位

- 风格 id：`spectrum`（库内 signal / 信号 家族）
- 名称：Shift in color, light or time
- 库内一句话：**Shift in color, light or time**
- 形状：cover　导航：pair　动效：slide
- 开场（opening）：Blend two colors from the work on one axis. Place the subject at the join.
- 转折（turn）：Move the join across the subject. Show the result on color two.
- 手机（phone）：Blend vertically. Keep type on solid color. Check contrast mid-move.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Crowd density alert shifts in color over time, live heatmap and trend" --from spectrum --start`
- 为什么配这单：异常聚集=密度随时间变色：热区按蓝黄橙红渐变，人数曲线标出突增拐点，颜色就是信号

## 2. 色彩与字体

- 色板：夜蓝 #0f2233 + 聚集紫 #7a6ad8 + 黄橙红四级
- 字体：思源黑体 + 数字等宽
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Blend two colors from the work on one axis. Place the subject at the join.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Move the join across the subject. Show the result on color two.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Blend vertically. Keep type on solid color. Check contrast mid-move.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 人群密度热区（canvas 渐变热力）
2. 白名单区域/时段用日历条配置
3. 白名单命中不再提示（可验证）
4. 人数曲线标出突增拐点

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
