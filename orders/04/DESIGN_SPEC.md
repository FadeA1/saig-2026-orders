# #04 打架斗殴（激烈肢体冲突）识别 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **proof**（Edits beside their effect）。

## 1. 风格定位

- 风格 id：`proof`（库内 workspace / 工作区 家族）
- 名称：Edits beside their effect
- 库内一句话：**Edits beside their effect**
- 形状：bench　导航：toolbar　动效：reveal
- 开场（opening）：Align the first field in a contrasting side panel with the detail it edits.
- 转折（turn）：Show the effect by a fixed source. Flag drafts. Group apply, undo and field errors.
- 手机（phone）：Shrink the preview above the tool on edit. Return focus to the change.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Incident review queue, approve or reject a detection, proof beside its effect" --from proof --start`
- 为什么配这单：冲突事件=左原片右判定：左侧前后 5 张抓拍胶片条，右侧置信度与排除原因，改一个标签右侧立刻变

## 2. 色彩与字体

- 色板：深炭 #17181c + 冲突品红 #c0446a + 米白底
- 字体：思源黑体 + 表格等宽数字
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Align the first field in a contrasting side panel with the detail it edits.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Show the effect by a fixed source. Flag drafts. Group apply, undo and field errors.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Shrink the preview above the tool on edit. Return focus to the change.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 前后各 5 张抓拍做胶片条（filmstrip）对比
2. 打闹/拥抱/表演误报给「排除原因」标签
3. 事件时间轴可拖拽回放
4. 导出事件台账 CSV

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
