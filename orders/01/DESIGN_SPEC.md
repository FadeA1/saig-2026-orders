# #01 大客流风险识别与预警 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **telemetry**（Signal above readings）。

## 1. 风格定位

- 风格 id：`telemetry`（库内 operations / 运营 家族）
- 名称：Signal above readings
- 库内一句话：**Signal above exact readings**
- 形状：strip　导航：bar　动效：draw
- 开场（opening）：Plot one signal over its readings. Label unit and interval. Keep the baseline faint.
- 转折（turn）：Link points and values. Separate gaps and zero. Freeze on pause. Date updates.
- 手机（phone）：Lead with value, period and status. Step by key or tap. Offer an accessible table.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Crowd density monitoring with live alerts and incident log, sensor readings and zone map of routes" --from telemetry --start`
- 为什么配这单：监控大屏要「信号在上、读数在下」：人群密度曲线放顶部，数字贴着曲线

## 2. 色彩与字体

- 色板：石墨灰 #1b1f23 + 信号青 #3aa6a0 + 预警红黄橙蓝
- 字体：系统等宽数字 + 思源黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Plot one signal over its readings. Label unit and interval. Keep the baseline faint.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Link points and values. Separate gaps and zero. Freeze on pause. Date updates.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Lead with value, period and status. Step by key or tap. Offer an accessible table.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 阈值面板支持拖滑块实时重算四级预警
2. 热力图用 canvas 离屏渲染（零依赖），支持时间回放
3. 任意区域手绘圈定后自动算出该区人数
4. 导出 PDF 摘要（纯手写 PDF，不装包）

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
