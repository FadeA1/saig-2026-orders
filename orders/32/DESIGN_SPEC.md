# #32 巴公房子中英文住客助手 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **sightline**（Long view to a destination）。

## 1. 风格定位

- 风格 id：`sightline`（库内 space / 空间 家族）
- 名称：Long view to a destination
- 库内一句话：**Long view to a destination**
- 形状：cover　导航：corner　动效：reframe
- 开场（opening）：Aim two edges at the subject. Keep the offer left.
- 转折（turn）：Cut closer along the same axis. Show the way in. Two stills work.
- 手机（phone）：Keep the path clear and words below.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs site "Guest guide, long view to a destination, story of the building" --from sightline --start`
- 为什么配这单：住客助手=老街建筑：左建筑故事右对话，双语切换

## 2. 色彩与字体

- 色板：砖红 #a43b2f + 米白 #fbf7ef + 墨绿
- 字体：宋体 + 衬线英文字体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Aim two edges at the subject. Keep the offer left.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Cut closer along the same axis. Show the way in. Two stills work.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Keep the path clear and words below.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 20 问答对 ≥17
2. 中英双语自然切换
3. 转人工（留言留资）
4. 不收集证件信息

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
