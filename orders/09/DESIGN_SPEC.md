# #09 用一句话查抓拍图片 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **inline**（Answer under its source）。

## 1. 风格定位

- 风格 id：`inline`（库内 workspace / 工作区 家族）
- 名称：Answer under its source
- 库内一句话：**Answer under its source**
- 形状：rows　导航：bar　动效：slide
- 开场（opening）：Name rows clearly. Give each one action. Open a shallow editor in the row.
- 转折（turn）：Hold the trigger still. Keep source and draft. Flag the exact field in error.
- 手机（phone）：Group name, status and value. Expand below. Restore focus on collapse.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Search answer under its source, query results list with photos" --from inline --start`
- 为什么配这单：一句话查图=搜索：结果紧贴描述词下方，每条有匹配理由

## 2. 色彩与字体

- 色板：纸白 #f7f5f0 + 靛蓝 #274bdb + 灰
- 字体：宋体标题 + 思源黑体正文
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Name rows clearly. Give each one action. Open a shallow editor in the row.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Hold the trigger still. Keep source and draft. Flag the exact field in error.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Group name, status and value. Expand below. Restore focus on collapse.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 10 条描述批量测试页（命中率自动算）
2. 时间段/摄像头筛选
3. 图片导出与结果卡片导出
4. 匹配理由：因为描述命中「红衣+背包」

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
