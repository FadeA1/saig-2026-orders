# #21 老顾客复购助手 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **directory**（Index beside a record）。

## 1. 风格定位

- 风格 id：`directory`（库内 workspace / 工作区 家族）
- 名称：Index beside a record
- 库内一句话：**Index beside a record**
- 形状：rail　导航：side　动效：dock
- 开场（opening）：Align record title and index rows. Mark selection in text and color.
- 转折（turn）：Switch in place. Keep search and scroll. On removal focus the next record. Offer undo.
- 手机（phone）：Separate list and detail. On return restore filter, scroll, choice and focus.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Customer list with records beside index, repeat orders and coupons" --from directory --start`
- 为什么配这单：复购助手=会员名录：左边名单索引（谁多久没来、谁快沉默），右边选中会员的券与核销记录

## 2. 色彩与字体

- 色板：会员折扣绿 #2f855a + 奶油 #fffbeb + 灰
- 字体：等宽数字 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Align record title and index rows. Mark selection in text and color.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Switch in place. Keep search and scroll. On removal focus the next record. Offer undo.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Separate list and detail. On return restore filter, scroll, choice and focus.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 入会/退订一步完成
2. 积分与券核销（前后端对账）
3. 复购率统计（图表 + 数字）
4. 沉默顾客提醒（7 天未来）

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
