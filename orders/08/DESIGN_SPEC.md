# #08 特殊装束与遮面提示 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **switchboard**（Shared scope over changing views）。

## 1. 风格定位

- 风格 id：`switchboard`（库内 workspace / 工作区 家族）
- 名称：Shared scope over changing views
- 库内一句话：**Shared scope over changing views**
- 形状：strip　导航：tabs　动效：stack
- 开场（opening）：Set scope and status over a full-width task. Use tabs for distinct views.
- 转折（turn）：Hold scope steady. Keep scroll, sort and filters per view. Announce loading and stale data.
- 手机（phone）：Wrap context. Name the view. Collapse long lists to one selector.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs dashboard "Alert settings and switches with shared scope over changing views, notification preferences" --from switchboard --start`
- 为什么配这单：本题是“开关”题：默认关闭 + 时段开关，界面以开关面板为中心

## 2. 色彩与字体

- 色板：中性灰 #e9e9e6 + 静默绿 #3f7a5a + 提示琥珀
- 字体：思源黑体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Set scope and status over a full-width task. Use tabs for distinct views.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Hold scope steady. Keep scroll, sort and filters per view. Announce loading and stale data.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Wrap context. Name the view. Collapse long lists to one selector.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 提示开关默认关，大开关 + 时段日历
2. 误报对比页明确列出汉服/cosplay/民族宗教服饰一律不提示
3. 超大件包裹与全脸遮挡两类分开统计
4. 值班记录导出

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
