# #28 施工进度和现场验收打卡 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **handover**（Work stages with a handover）。

## 1. 风格定位

- 风格 id：`handover`（库内 operations / 运营 家族）
- 名称：Work stages with a handover
- 库内一句话：**Work stages with a handover**
- 形状：board　导航：bar　动效：slide
- 开场（opening）：Give each stage a column and total. Widen the bottleneck for cause and next step.
- 转折（turn）：Move by named action. Update both counts. Roll back on failure. Say who acts next.
- 手机（phone）：Show one stage and adjacent counts. Move by button. Keep completed work in reach.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Construction tasks board with handover stages, kanban of checkpoints" --from handover --start`
- 为什么配这单：现场打卡=工序交接：阶段看板 + 点位进度表

## 2. 色彩与字体

- 色板：工地黄 #f2b705 + 石灰 #3a3a3a + 白
- 字体：粗黑体 + 等宽
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Give each stage a column and total. Widen the bottleneck for cause and next step.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Move by named action. Update both counts. Roll back on failure. Say who acts next.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Show one stage and adjacent counts. Move by button. Keep completed work in reach.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 打卡 ≤3 步（选点位→勾选→提交）
2. 进度表按点位聚合
3. 与效果图不符提示
4. 照片（虚构）缩略图

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
