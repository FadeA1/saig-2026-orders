# #15 需求匹配：派给最合适的几个豚豚 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **roster**（Resources by time or capacity）。

## 1. 风格定位

- 风格 id：`roster`（库内 operations / 运营 家族）
- 名称：Resources by time or capacity
- 库内一句话：**Resources by time or capacity**
- 形状：matrix　导航：toolbar　动效：slide
- 开场（opening）：Pin resources beside a pale grid. Map time or capacity to position. Mark conflicts by texture and text.
- 转折（turn）：Preview displaced work and free space before commit. Restore both on cancel.
- 手机（phone）：List times and capacity by day or group. Show conflicts before confirming a move.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Match requests to helpers by availability and capacity, shifts schedule" --from roster --start`
- 为什么配这单：匹配排序=资源按时间/容量排：候选人卡片带 4 项打分 + 理由

## 2. 色彩与字体

- 色板：浅蓝灰 #eef2f7 + 匹配青 #2c7a7b + 未命中灰
- 字体：思源黑体 + 等宽时段
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Pin resources beside a pale grid. Map time or capacity to position. Mark conflicts by texture and text.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Preview displaced work and free space before commit. Restore both on cancel.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：List times and capacity by day or group. Show conflicts before confirming a move.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 排序理由可视化（距离/空闲/意愿/信用 四维打分明细）
2. 每轮最多 3 人 → 没人接自动扩大（扩大有记录）
3. 10 条求助批量测试，平均 3 轮内有人接
4. 可现场发求助看实时匹配

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
