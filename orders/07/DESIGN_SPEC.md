# #07 人与物图片轨迹溯源（跨摄像头） · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **afterimage**（Matched input and output）。

## 1. 风格定位

- 风格 id：`afterimage`（库内 signal / 信号 家族）
- 名称：Matched input and output
- 库内一句话：**Matched input and output**
- 形状：spread　导航：local　动效：reveal
- 开场（opening）：Match one detail across unequal views. Set action on solid color.
- 转折（turn）：Slide the seam across that detail. Offer both views and a live demo.
- 手机（phone）：Stack named states at equal width. Switch long views.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Matched input photo and output search result, appearance search across cameras" --from afterimage --start`
- 为什么配这单：轨迹溯源=输入图与输出结果对照：上面目标图，下面跨镜轨迹

## 2. 色彩与字体

- 色板：夜翠 #0d2b2a + 轨迹青 #28b0a8 + 白
- 字体：等宽数字 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Match one detail across unequal views. Set action on solid color.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Slide the seam across that detail. Offer both views and a live demo.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Stack named states at equal width. Switch long views.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 目标图→4 个摄像头抓拍匹配结果并排对照
2. 轨迹按时间顺序画在平面示意图上
3. 只展示外观特征向量（明确标注未用人脸）
4. 检索耗时显示 ≤1 分钟倒计时

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
