# #33 Mark印时间胶囊：写给十年后的自己 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **cameo**（Small photo with room to grow）。

## 1. 风格定位

- 风格 id：`cameo`（库内 photographic / 摄影 家族）
- 名称：Small photo with room to grow
- 库内一句话：**Small photo with room to grow**
- 形状：island　导航：local　动效：reframe
- 开场（opening）：Isolate a small, sharp photo in open space.
- 转折（turn）：Enlarge around one fixed detail. Align the next answer to it.
- 手机（phone）：Keep the action close. Widen the second view.
- 取骨架命令（实测可用）：`node ~/.qoder-cn/skills/design-taste-frontend/scripts/style.mjs portfolio "Small photo with room to grow, personal letter keepsake" --media photo --from cameo --start`
- 为什么配这单：时间胶囊=一封小信：留白多、字句被珍视

## 2. 色彩与字体

- 色板：夜蓝 #1b2a4a + 星光金 #d4a94e + 米白
- 字体：宋体 + 手写感引言
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Isolate a small, sharp photo in open space.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Enlarge around one fixed detail. Align the next answer to it.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Keep the action close. Widen the second view.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 3 分钟陪聊出“写给十年后的自己”
2. 本人确认后才保存（二次确认弹窗）
3. 配图 + NFC 写入页（nfc.json）
4. 文字必须是用户自己的意思

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
