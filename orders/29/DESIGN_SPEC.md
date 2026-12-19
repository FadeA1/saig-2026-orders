# #29 设计稿一键出印刷文件 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **worktop**（Tools at the working edge）。

## 1. 风格定位

- 风格 id：`worktop`（库内 workspace / 工作区 家族）
- 名称：Tools at the working edge
- 库内一句话：**Tools at the working edge**
- 形状：canvas　导航：toolbar　动效：hinge
- 开场（opening）：Fill the screen with the work. Align tools left. Mark selection in place and in text.
- 转折（turn）：Open tools at the selection. Hold work still. Preview with undo. Return focus on close.
- 手机（phone）：Keep preview over tools. Offer buttons for gestures. Allow for the keyboard.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Print files worktop, tools at the working edge, parameters panel" --from worktop --start`
- 为什么配这单：出印刷文件=工作台：文件列表在边，参数面板在侧，预览居中

## 2. 色彩与字体

- 色板：印刷青 #1f7a8c + 纸白 #f8f7f3 + 裁切线红
- 字体：等宽数字 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Fill the screen with the work. Align tools left. Mark selection in place and in text.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Open tools at the selection. Hold work still. Preview with undo. Return focus on close.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Keep preview over tools. Offer buttons for gestures. Allow for the keyboard.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 10 个文件尺寸/出血/分辨率校验表
2. 零依赖生成 PDF（手写 PDF 1.4 结构）
3. 命名规则检查（规格_尺寸_版本）
4. 一键校验 10 个文件

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
