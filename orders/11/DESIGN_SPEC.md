# #11 豚豚帮我找人带饭：A2A 互助单全流程 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **peek**（Small figure follows a change）。

## 1. 风格定位

- 风格 id：`peek`（库内 character / 角色 家族）
- 名称：Small figure follows a change
- 库内一句话：**Small figure follows a change**
- 形状：island　导航：inset　动效：hinge
- 开场（opening）：Place the figure low on one edge and its object high opposite. State the offer.
- 转折（turn）：Follow the object on change. Leave the result in text.
- 手机（phone）：Bring object and action closer. Keep hit areas clear.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Chat assistant that follows a task, small helper shows how the errand is going" --from peek --start`
- 为什么配这单：豚豚=跟着任务跑的小角色：对话气泡里小豚豚随状态变化出现（发单/协商/待确认/送达），三栏并排（主人端/豚豚端/协商日志）

## 2. 色彩与字体

- 色板：奶油白 #fbf8f1 + 豚豚粉 #e86a92 + 墨绿 #1f6f5c
- 字体：圆体标题 + 思源黑体正文
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Place the figure low on one edge and its object high opposite. State the offer.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Follow the object on change. Leave the result in text.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Bring object and action closer. Keep hit areas clear.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 接入 DeepSeek 网关让豚豚真的会说话（没 Key 时用本地模板兜底，页面显示“模板模式”）
2. 一键演示按钮：自动跑通一单并逐步高亮状态条
3. 协议 JSON 实时预览（每条消息生成即显示）
4. 互评后信用分即时刷新

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
