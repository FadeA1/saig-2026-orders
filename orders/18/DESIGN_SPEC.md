# #18 店主语音记账和备料建议 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **track**（Playhead across a sequence）。

## 1. 风格定位

- 风格 id：`track`（库内 signal / 信号 家族）
- 名称：Playhead across a sequence
- 库内一句话：**Playhead across a sequence**
- 形状：row　导航：edge　动效：dock
- 开场（opening）：Enlarge one frame over a low strip. Defer time marks to playback.
- 转折（turn）：Open paused at the chosen instant. Offer seeking and the full result.
- 手机（phone）：Keep the frame large above seeking and time marks.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Voice bookkeeping, playhead across a sequence of transcribed expenses" --from track --start`
- 为什么配这单：语音记账=一条时间轴：说一句话，时间轴上滚出识别到的金额与品名，日/周报像账本页

## 2. 色彩与字体

- 色板：账本米 #f7f3e8 + 墨绿 #2f5d50 + 红线
- 字体：等宽数字 + 宋体
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Enlarge one frame over a low strip. Defer time marks to playback.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Open paused at the chosen instant. Offer seeking and the full result.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Keep the frame large above seeking and time marks.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 语音输入（webkitSpeechRecognition）+ 文本回退双通道
2. 识别金额/品名并高亮
3. 备料建议带理由（为什么建议多备）
4. 日/周报自动汇总

> 升级是加分项：先把 acceptance.md 的 4 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
