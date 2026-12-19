# #30 OPC 市集摊主一句话开店 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **stage**（Performer demonstrates with one prop）。

## 1. 风格定位

- 风格 id：`stage`（库内 character / 角色 家族）
- 名称：Performer demonstrates with one prop
- 库内一句话：**Performer demonstrates with one prop**
- 形状：caption　导航：quiet　动效：dock
- 开场（opening）：Draw distinct silhouettes on a wide stage.
- 转折（turn）：Move the prop to a full-width demo. Return it in miniature on change.
- 手机（phone）：Stack both between name and controls.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Shop page demo, performer shows a one sentence shop with one prop" --from stage --start`
- 为什么配这单：一句话开店=舞台：三句话输入在中间，店铺页是成果展台

## 2. 色彩与字体

- 色板：市集橙 #ff7a45 + 奶白 #fff9f2 + 市集蓝
- 字体：手写感标题 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Draw distinct silhouettes on a wide stage.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Move the prop to a full-width demo. Return it in miniature on change.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Stack both between name and controls.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 三句话 → 店铺页 + 商品卡（≤10 分钟）
2. 问答智能体（价格/营业时间/配料）
3. 扫码分享（分享链接 + 二维码占位）
4. 5 个样例店铺

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
