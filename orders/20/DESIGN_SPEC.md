# #20 鱼籽炸酱面门店海报和图文 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **showcase**（One exhibit against flat color）。

## 1. 风格定位

- 风格 id：`showcase`（库内 objects / 物件 家族）
- 名称：One exhibit against flat color
- 库内一句话：**One exhibit against flat color**
- 形状：center　导航：corner　动效：reveal
- 开场（opening）：Cut a rectangular window in solid color. Set name and action just outside.
- 转折（turn）：Hold the work as the wall recedes. Show its setting. Keep choices.
- 手机（phone）：Fit the work whole above name and action.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs software "Poster showcase, one offer against flat color" --from showcase --start`
- 为什么配这单：门店海报=一幅展品居中：海报就是主角，图文可下载

## 2. 色彩与字体

- 色板：酱面红 #a3281d + 米白 #fff8ec + 金
- 字体：楷体标题 + 黑体正文
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Cut a rectangular window in solid color. Set name and action just outside.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Hold the work as the wall recedes. Show its setting. Keep choices.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Fit the work whole above name and action.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 海报模板 3 套（竖版朋友圈/门店张贴/菜单合辑）
2. AI 生成图带“AI 生成”标识 + 元数据
3. 一键导出 PNG/打印尺寸
4. 图文文案 + 话题标签

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
