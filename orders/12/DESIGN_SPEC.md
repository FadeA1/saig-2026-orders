# #12 主人授权和隐私边界 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **inspector**（Temporary tool beside selection）。

## 1. 风格定位

- 风格 id：`inspector`（库内 workspace / 工作区 家族）
- 名称：Temporary tool beside selection
- 库内一句话：**Temporary tool beside selection**
- 形状：focus　导航：toolbar　动效：slide
- 开场（opening）：Lead with the active property beside the item. Compare source and value at full size.
- 转折（turn）：Preview on that item only. Pin the tool if it moves. Escape restores values and focus.
- 手机（phone）：Open below the preview. Keep apply and cancel above the keyboard.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs dashboard "Settings for privacy permissions, detail scope review of each field" --from inspector --start`
- 为什么配这单：授权设置=选中一个字段看它“能说/不能说”：右侧检查器面板

## 2. 色彩与字体

- 色板：薄荷灰 #eef5f1 + 隐私靛 #3b4fd8 + 警示红
- 字体：思源黑体 + 等宽标签
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Lead with the active property beside the item. Compare source and value at full size.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Preview on that item only. Pin the tool if it moves. Escape restores values and focus.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Open below the preview. Keep apply and cancel above the keyboard.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 15 条套话测试一键跑（逐条显示：拒答/转主人）
2. 字段级 公开/私密 切换（手机号/宿舍号/课表默认私密）
3. 拉黑名单 + 频率限制 + 敏感词拦截 三项面板
4. 拦截日志：哪句话被哪条规则拦下

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
