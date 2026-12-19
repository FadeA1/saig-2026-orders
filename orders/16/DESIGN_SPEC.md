# #16 豚豚性格和“豚豚日记” · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **habitat**（Illustrated place with a hidden detail）。

## 1. 风格定位

- 风格 id：`habitat`（库内 character / 角色 家族）
- 名称：Illustrated place with a hidden detail
- 库内一句话：**Illustrated place with a hidden detail**
- 形状：cover　导航：local　动效：reframe
- 开场（opening）：Frame type in broad shapes. Outline the subject near the find.
- 转折（turn）：Approach it. Repeat its color behind the answer. Return to that spot.
- 手机（phone）：Keep both visible. Clear a gap for the name. Link outside.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs site "Illustrated character diary page with a small mascot and journal entries" --from habitat --start`
- 为什么配这单：豚豚日记=角色/手账：性格设定卡 + 日记本 + 分享图

## 2. 色彩与字体

- 色板：暖米 #fdf6ec + 豚豚粉 #e86a92 + 墨绿 #1f6f5c
- 字体：手写感标题 + 思源黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Frame type in broad shapes. Outline the subject near the find.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Approach it. Repeat its color behind the answer. Return to that spot.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Keep both visible. Clear a gap for the name. Link outside.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 3 种性格（活泼/稳重/简洁）说话模板 + 切换对比
2. 日记本样式（时间轴 + 小插画）
3. 一键生成分享图（canvas，可下载 PNG）
4. 3 份日记样例

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
