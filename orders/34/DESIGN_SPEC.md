# #34 助残机器人咖啡厅远程上岗排班 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **agenda**（Bookings with conflicts in context）。

## 1. 风格定位

- 风格 id：`agenda`（库内 operations / 运营 家族）
- 名称：Bookings with conflicts in context
- 库内一句话：**Bookings with conflicts in context**
- 形状：calendar　导航：tabs　动效：dock
- 开场（opening）：Align times by a wide booking lane. Size by known duration only. Mark conflicting entries.
- 转折（turn）：Keep time fixed across resources and days. Preview gaps and affected neighbors before save.
- 手机（phone）：Show a day and next gap. Group names, times and conflicts. Restore position.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Shift schedule bookings with conflicts, accessible roster by time slot" --from agenda --start`
- 为什么配这单：排班=时段×人的预约表：班次冲突在格子旁直接标出来，大字高对比，读屏/语音/键盘全可用

## 2. 色彩与字体

- 色板：咖啡棕 #4b3621 + 奶白 #fdf8f0 + 无障碍蓝
- 字体：大字号黑体 + 高对比
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Align times by a wide booking lane. Size by known duration only. Mark conflicting entries.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Keep time fixed across resources and days. Preview gaps and affected neighbors before save.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Show a day and next gap. Group names, times and conflicts. Restore position.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 按可工作时段自动排班（矩阵）
2. 在线培训打卡 + 上岗计时结算
3. 读屏 aria + 大字（≥18px）+ 语音操作
4. 无障碍对比度 ≥4.5:1

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
