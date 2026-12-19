# #02 车流统计与机动车、非机动车穿行识别 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **surveyor**（Map with a linked list）。

## 1. 风格定位

- 风格 id：`surveyor`（库内 operations / 运营 家族）
- 名称：Map with a linked list
- 库内一句话：**Map with a linked list**
- 形状：canvas　导航：side　动效：reframe
- 开场（opening）：Pair the map with search results. Outline selections. Describe spatial links in the list.
- 转折（turn）：Select from either side. Fit on request. Keep filters and choice across views.
- 手机（phone）：Name the view switch. Save choice and extent. Give text directions.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Traffic count map with routes and locations, dispatch across cameras" --from surveyor --start`
- 为什么配这单：车流本质是空间问题：地图与清单左右联动，一眼对得上

## 2. 色彩与字体

- 色板：墨蓝 #12304d + 路网黄 #d8a13a + 中性灰
- 字体：思源黑体 + 等宽数字
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Pair the map with search results. Outline selections. Describe spatial links in the list.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Select from either side. Fit on request. Keep filters and choice across views.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Name the view switch. Save choice and extent. Give text directions.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 禁行区可在画布上绘制并保存为多边形
2. 行驶方向用箭头粒子动画表示（CSS/canvas）
3. 三类目标（机动车/非机动车/行人）分色计数
4. 误报每小时统计报表自动生成

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
