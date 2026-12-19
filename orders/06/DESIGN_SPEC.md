# #06 管制刀具类物品识别 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **window**（One result opens into a tool）。

## 1. 风格定位

- 风格 id：`window`（库内 signal / 信号 家族）
- 名称：One result opens into a tool
- 库内一句话：**One result opens into a tool**
- 形状：side　导航：rail　动效：hinge
- 开场（opening）：Show a result at left. Group the words. Keep tools below.
- 转折（turn）：Turn the work to reveal the input. Carry edits into a full-width demo.
- 手机（phone）：Put input below the result. Keep edits on rotation.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Weapon detection result opens into a review tool, zoom and compare" --from window --start`
- 为什么配这单：刀具命中=一个结果打开一套复核工具：命中卡片点开就是放大图 + 置信度 + 扫帚/雨伞等误报对照

## 2. 色彩与字体

- 色板：深铅灰 #1d1f22 + 危险橙 #d35400 + 中性白
- 字体：思源黑体 + 等宽数字
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Show a result at left. Group the words. Keep tools below.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Turn the work to reveal the input. Carry edits into a full-width demo.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Put input below the result. Keep edits on rotation.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 置信度条 + 放大图并排
2. 常见长条物（扫帚/雨伞/旗杆）误报对照样本库
3. 道具刀具与真实刀具用「仅提示」措辞区分
4. 命中后一键标误报并记录

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
