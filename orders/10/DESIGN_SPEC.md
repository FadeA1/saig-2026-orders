# #10 统一预警看板与人工复核闭环 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **spotlight**（One decision at a time）。

## 1. 风格定位

- 风格 id：`spotlight`（库内 workspace / 工作区 家族）
- 名称：One decision at a time
- 库内一句话：**One decision at a time**
- 形状：focus　导航：within　动效：reframe
- 开场（opening）：Enlarge the choice by its evidence. Mute edges. Give one action strong color.
- 转折（turn）：Preview impact. Keep progress and a way back. Advance on confirmation. Offer retry.
- 手机（phone）：Order by decision, evidence, edit and action. Keep draft and back link.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Review one alert at a time, approve, triage inbox board" --from spotlight --start`
- 为什么配这单：值班看板=一次只决定一条：中间高亮当前提示（点位+截图联动），确认/误报/处置三个按钮就在手边

## 2. 色彩与字体

- 色板：仪表灰 #20242a + 三态色：确认绿/误报灰/处置橙
- 字体：等宽数字 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Enlarge the choice by its evidence. Mute edges. Give one action strong color.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Preview impact. Keep progress and a way back. Advance on confirmation. Offer retry.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Order by decision, evidence, edit and action. Keep draft and back link.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 地图点位/列表/截图点击互相同步高亮
2. 确认·误报·已处置三态按钮 + 处置记录可追溯
3. 值班日报自动生成（当日提示数/处置数/误报率）
4. 大屏 + 手机两套布局

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
