# #26 活动布置方案智能体（开幕式现场发单） · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **model-table**（Small world from above）。

## 1. 风格定位

- 风格 id：`model-table`（库内 space / 空间 家族）
- 名称：Small world from above
- 库内一句话：**Small world from above**
- 形状：caption　导航：local　动效：orbit
- 开场（opening）：Share floor and light across a model or paper plan.
- 转折（turn）：Lift one part to life size. Show it working. Return it changed.
- 手机（phone）：Turn the plan upright. Name parts if sides switch. Keep one set of controls.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Small world from above, floor plan model of an event layout" --from model-table --start`
- 为什么配这单：布置方案=俯视平面图：点位图是主角，效果图在侧

## 2. 色彩与字体

- 色板：暖木 #f3e8d5 + 蜂鸟黄 #e0a020 + 草绿
- 字体：粗黑体 + 等宽尺寸
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Share floor and light across a model or paper plan.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Lift one part to life size. Show it working. Return it changed.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Turn the plan upright. Name parts if sides switch. Keep one set of controls.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 平面图 SVG 手绘（网格 + 点位 + 尺寸标注）
2. 效果图 AI 生成并标“示意”
3. 物料清单（尺寸/材质/数量）+ 报价按价格表算
4. 2 个场地各跑一遍

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
