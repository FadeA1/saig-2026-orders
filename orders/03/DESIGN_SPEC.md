# #03 有人晕倒、跌倒识别 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **triage-desk**（Queue by next decision）。

## 1. 风格定位

- 风格 id：`triage-desk`（库内 operations / 运营 家族）
- 名称：Queue by next decision
- 库内一句话：**Queue by next decision**
- 形状：lane　导航：side　动效：slide
- 开场（opening）：Group by reason beside one open case. Show known owner and age. Reserve warmth for exceptions.
- 转折（turn）：Show destination. Hold the next case at eye level. Retries must act only once.
- 手机（phone）：Short queue by one case. Return to the next row. Allow taps.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Alert inbox queue by priority, incidents triage and review board" --from triage-desk --start`
- 为什么配这单：倒地提示是值班员要立刻处置的队列：按“下一个该处理谁”排

## 2. 色彩与字体

- 色板：暖灰 #f4f1ec + 警戒橙 #c25a2e + 青灰状态色
- 字体：思源黑体 + 等宽时间戳
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Group by reason beside one open case. Show known owner and age. Reserve warmth for exceptions.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Show destination. Hold the next case at eye level. Retries must act only once.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Short queue by one case. Return to the next row. Allow taps.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 提示卡按紧急度自动排序，超过 15 秒未处理变红
2. 15 秒延迟用前端计时器可视化
3. 误报「蹲坐/弯腰」用姿态骨架示意区分
4. 每条提示可一键标误报并进入误报样本库

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
