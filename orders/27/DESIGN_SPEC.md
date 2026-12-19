# #27 物料清单和报价自动核算 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **folio**（Document with aligned facts）。

## 1. 风格定位

- 风格 id：`folio`（库内 workspace / 工作区 家族）
- 名称：Document with aligned facts
- 库内一句话：**Document with aligned facts**
- 形状：sheet　导航：within　动效：draw
- 开场（opening）：Inset one broad document. Align result with source and action.
- 转折（turn）：Briefly highlight changed sources. Pair open issues and fixes with the result.
- 手机（phone）：Cut margins first. Wrap values with units. Follow evidence with action.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Quotation document with aligned facts, invoices and totals" --from folio --start`
- 为什么配这单：报价核算=单据：行项对齐，合计大写显眼

## 2. 色彩与字体

- 色板：报价白 #fbfaf6 + 蜂鸟蓝 #2b6cb0 + 警示红
- 字体：等宽数字 + 宋体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Inset one broad document. Align result with source and action.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Briefly highlight changed sources. Pair open issues and fixes with the result.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Cut margins first. Wrap values with units. Follow evidence with action.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 面积/数量/单价/税点/合计自动算
2. 大小写金额正反转换校验
3. 对照点位清单提示漏项
4. 导师改 5 处错漏能检出 ≥4 处

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
