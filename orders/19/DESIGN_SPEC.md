# #19 外卖评价回复助手 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **steps**（Two lines step across a change）。

## 1. 风格定位

- 风格 id：`steps`（库内 type / 字体 家族）
- 名称：Two lines step across a change
- 库内一句话：**Two lines step across a change**
- 形状：type　导航：edge　动效：slide
- 开场（opening）：Indent support to match the second phrase.
- 转折（turn）：Align the lines as the example changes. Expand to a working view.
- 手机（phone）：Tighten the indent. Step in again for the example.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs software "Reply drafts, two lines step across a change, review answer beside review" --from steps --start`
- 为什么配这单：评价回复=两行错位对照：上面顾客原文、下面店主回复，中间一步“改一版”，草稿箱在侧

## 2. 色彩与字体

- 色板：评价白 #fafafa + 好评绿 #2f855a + 差评红 #c53030
- 字体：思源黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Indent support to match the second phrase.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Align the lines as the example changes. Expand to a working view.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Tighten the indent. Step in again for the example.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 评价分类（好评/中评/差评/其他）自动打标
2. 生成回复进草稿箱，店主确认才发出
3. 回复模板可编辑
4. 导出本月回复台账

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
