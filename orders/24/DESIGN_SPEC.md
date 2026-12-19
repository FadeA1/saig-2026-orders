# #24 文化活动策划和报名助手 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **playbill**（Event led by name, date or place）。

## 1. 风格定位

- 风格 id：`playbill`（库内 type / 字体 家族）
- 名称：Event led by name, date or place
- 库内一句话：**Event led by name, date or place**
- 形状：column　导航：local　动效：draw
- 开场（opening）：Run the organizer up the spine. Enlarge the event. Include date or place.
- 转折（turn）：Open the schedule there. End on availability or contact.
- 手机（phone）：Lay the spine flat. Group date, place and action. Keep native numerals.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs site "Event programme led by name date and place, booking tickets" --from playbill --start`
- 为什么配这单：活动策划=节目单：日期/场地做主角，报名在底部

## 2. 色彩与字体

- 色板：米色 #fdf8ef + 朱砂 #b23a2f + 墨黑
- 字体：宋体标题 + 等宽日期
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Run the organizer up the spine. Enlarge the event. Include date or place.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Open the schedule there. End on availability or contact.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Lay the spine flat. Group date, place and action. Keep native numerals.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 策划案模板（目标/流程/物料/预算/分工）
2. 报名表 + 名单导出 CSV
3. 提醒（站内 + 可下载 ics 日历）
4. 海报生成（模板 + AI 标识）

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
