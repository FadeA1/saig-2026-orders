# #23 江岸老街故事讲解智能体 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **library**（One work opens into a collection）。

## 1. 风格定位

- 风格 id：`library`（库内 index / 索引 家族）
- 名称：One work opens into a collection
- 库内一句话：**One work opens into a collection**
- 形状：index　导航：edge　动效：slide
- 开场（opening）：Set name and browse link by a large work. Defer captions to the list.
- 转折（turn）：Vary scale in the index. Restore position on return.
- 手机（phone）：Lead with name and work. Keep a way back.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "One story opens into a collection, archive of old buildings with sources" --from library --start`
- 为什么配这单：老街故事=老图书馆：左书目右讲解，每条史实挂出处

## 2. 色彩与字体

- 色板：旧书黄 #f6efe0 + 砖红 #8c3b2e + 墨绿
- 字体：宋体标题 + 黑体正文
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Set name and browse link by a large work. Defer captions to the list.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Vary scale in the index. Restore position on return.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Lead with name and work. Keep a way back.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 10 栋老建筑知识卡（带出处字段）
2. 每条回答必带出处；无出处回“暂无确切资料”
3. 中英双语切换
4. 语音朗读（speechSynthesis）

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
