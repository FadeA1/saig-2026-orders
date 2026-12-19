# #17 扫码点单智能体 · 设计规格（独特 UI 风格）

> 与另外 33 单不重样：本单用 **catalogue**（Archive by a meaningful key）。

## 1. 风格定位

- 风格 id：`catalogue`（库内 index / 索引 家族）
- 名称：Archive by a meaningful key
- 库内一句话：**Archive by a meaningful key**
- 形状：index　导航：rail　动效：dock
- 开场（opening）：Put name and scope on a narrow spine. Size by scale or importance.
- 转折（turn）：Move scope with its group. Show work whole. Restore selection on return.
- 手机（phone）：Stagger unequal columns. Keep source order and choice.
- 取骨架命令（实测可用）：`node ~/.qoder/skills/design-taste-frontend/scripts/style.mjs software "Menu catalogue ordering by category, scan to order dishes" --from catalogue --start`
- 为什么配这单：扫码点单=按品类索引的菜单牌：面 / 小菜 / 饮品分区，大字大图，先看菜再点

## 2. 色彩与字体

- 色板：面汤暖黄 #f6e7c8 + 酱红 #9c2b1f + 木色
- 字体：粗黑体标题 + 楷体点缀
- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。

## 3. 页面骨架（必须长成这样，别套通用后台模板）

1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。
2. **主舞台**：Put name and scope on a narrow spine. Size by scale or importance.——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。
3. **核心操作区**：Move scope with its group. Show work whole. Restore selection on return.。
4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。
5. **手机端（≤640px）**：Stagger unequal columns. Keep source order and choice.。

## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）

1. 菜品售罄/改价即时同步（后台改前台立刻变）
2. 订单状态机 待接单→制作→可取（后厨端消息）
3. 扫码入口用二维码 + 短链页
4. 老人模式：大按钮大字号

> 升级是加分项：先把 acceptance.md 的 5 条验收全部做通、测试全过，再回来做升级。

## 5. 不要长成这样（反 AI 味清单）

- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白
- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞
- ❌ emoji 当图标（用内联 SVG 或字符）
- ❌ 占位：
- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」
- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。
