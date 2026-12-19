# #25 AIGC 作品标识和版权自查工具 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **audit**（Verify a change against its source）。

## 1. 风格定位

- 风格 id：`audit`（库内 operations / 运营 家族）
- 名称：Verify a change against its source
- 库内一句话：**Verify a change against its source**
- 形状：bench　导航：bar　动效：reveal
- 开场（opening）：Align old and new per field. Mark changes by shape and one accent.
- 转折（turn）：Apply only the choice. Update open counts and totals. Offer original and undo.
- 手机（phone）：Stack pairs by field. Filter to changes. Keep position on choice.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Audit review of AI labels, reconcile certificate against source" --from audit --start`
- 为什么配这单：版权自查=审计表：每条规则左边打勾右边看证据

## 2. 色彩与字体

- 色板：黑白灰 + 通过绿 #2f855a + 不符红 #c53030
- 字体：等宽 + 黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Align old and new per field. Mark changes by shape and one accent.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Apply only the choice. Update open counts and totals. Offer original and undo.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Stack pairs by field. Filter to changes. Keep position on choice.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 20 张图判对 ≥18 的批量测试页
2. 元数据字段可写可读（aigc/source/license/generatedBy）
3. 登记表导出 CSV
4. 规则清单公开（5 条）

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
