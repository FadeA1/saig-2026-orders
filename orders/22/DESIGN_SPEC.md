# #22 老街文创图案设计助手 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **editions**（Revisions at equal scale）。

## 1. 风格定位

- 风格 id：`editions`（库内 operations / 运营 家族）
- 名称：Revisions at equal scale
- 库内一句话：**Revisions at equal scale**
- 形状：focus　导航：tabs　动效：reveal
- 开场（opening）：Compare from one origin on neutral ground. Set version, owner and decision outside.
- 转折（turn）：Share zoom and position. Link notes to revisions. Flag stale reviews before action.
- 手机（phone）：Switch by version name above. List notes below. Keep actions off the work.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Pattern revisions at equal scale, review editions of print files" --from editions --start`
- 为什么配这单：文创图案=多版并列：三种产品尺寸并排看

## 2. 色彩与字体

- 色板：老街砖 #a0522d + 青瓦 #2f6b6b + 米白
- 字体：宋体 + 思源黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Compare from one origin on neutral ground. Set version, owner and decision outside.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Share zoom and position. Link notes to revisions. Flag stale reviews before action.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Switch by version name above. List notes below. Keep actions off the work.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 3 种产品尺寸（帆布袋 34×40 / 笔记本 A5 / 明信片 148×100）带 3mm 出血
2. 图案预览可换配色
3. 素材来源表（每张图出处/许可）
4. 导出打样尺寸 PNG

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
