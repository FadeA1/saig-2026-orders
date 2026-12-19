# #20 鱼籽炸酱面门店海报和图文 · 验收用例

- 发单方：陶仙居鱼籽炸酱面　导师席：T03 小店与本地生活　难度：C · 40 分　截止：12.19（周六）18:00
- 交付物：海报和菜单源文件；6 张图文；现场演示 5 分钟＋5 张关键截图
- 部署：**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）
- 红线（碰一条 0 分）：
  - 不写“最正宗”“第一”等极限词，不写功效类说法
  - 不用明星肖像和他人作品

## 验收用例（逐条打勾，现场照这个演）

| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |
|---|---|---|---|---|---|
| 1 | 海报和菜单能直接印 | 35 | 导印刷尺寸文件，核对尺寸/分辨率后试印一张 | 01 主界面 | 脚本 3 条 |
| 2 | 图文能直接发 | 30 | 导出图文，看尺寸与文案是否能直接发到社交平台 | 02 核心操作 | 脚本 3 条 |
| 3 | AI 标识齐全 | 20 | 看每张 AI 图的「AI 生成」标识和元数据字段是否都在 | 03 结果 / 记录 | 脚本 2 条 |
| 4 | 说明完整 | 15 | 看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全 | 04 手机端 / 细节 | 自查 |
| — | **合计** | **100** | | | |

## 背景（手册原文）

想用好看的图片在小红书、大众点评和门店里讲好这碗面。

## 素材来源（手册原文）

不提供素材。菜品和门头图片自己去店里拍（店家同意），或用 AI 生成并加标识。

## 要做什么（手册原文，一条不漏）

1. 出 2 张门店海报（A2 竖版）和 1 张新菜单图
2. 出 6 张小红书图文（封面、正文图和文案）
3. 所有 AI 生成的图片加 AI 生成标识

## 红线自查

- [x] 不写“最正宗”“第一”等极限词，不写功效类说法
      - 怎么保证：`code/lib/rules.mjs` 的 `BANNED` 37 条（绝对化 / 夸大 / 医疗保健类，以 \uXXXX 存放）+ `SAFE` 替换表；`guardCopy` 在保存前（`patchPoster` → `/api/copy`）与出图前（`renderPoster / renderMenu / renderXhs` 开头）两处过滤，命中即换说法并在面板写「已过滤：…」；`/api/check` 文案体检返回命中与改后文本；测试 B1 逐词断言（含 8 个常见词）；`node redcheck.mjs --strict` 扫 code/ + README.md + docs/ → 0 命中
- [x] 不用明星肖像和他人作品
      - 怎么保证：全部图形由 `code/lib/rules.mjs` 用 SVG 基本图元（rect / circle / ellipse / path / line / text）代码自绘，无 <image>、无 href、无 base64 位图、无 @font-face、无任何外链（SVG 只带 w3.org 命名空间）；字体用系统字体栈（楷体 / 黑体 / 宋体）；页面与源码无图库 / 作品站名、无真实名人；每件展品元数据 source 写「本地矢量模板（SVG 自绘）…」、license 写「店方自用（自绘原创，不含他人肖像与版权素材）」；测试 B2 逐件断言

## 本单特有交付

- `code/` 可运行（`node server.mjs` → http://127.0.0.1:8787）
- `selftest/` 自测脚本与输出（通过率 X/Y）
- `README.md` 一页说明（用了什么模型、许可证、自测结果、硬件环境）
- `evidence/01..05.png` 五张关键截图（对应上表 5 条验收）
- 手册要求：海报和菜单源文件
- 手册要求：6 张图文

## 本单文件一览（都在 `orders/20/`）

| 文件 | 给谁 | 用途 |
|---|---|---|
| `acceptance.md` | 全员 | 验收表 + 红线 + 接力口令（唯一权威，不许改） |
| `PROMPT_main.md` | Qoder | 正面提示词：做什么、怎么做好、往哪儿升级 |
| `PROMPT_negative.md` | Qoder | 反面约束：红线禁区 + 通用禁令（贴完正面必须接这段） |
| `PROMPT_qoder.md` | Qoder | 合并版，整段粘贴一次到位（= main + 设计 + API + negative + 复检） |
| `DESIGN_SPEC.md` | Qoder | 本单独有 UI 风格规格（风格 id、布局骨架、色彩、页面） |
| `API_PLAN.md` | Qoder | 可选在线能力接入方案（无 Key 自动降级，绝不泄露 Key） |
| `TEST_PLAN.md` | dsh / 复检 | 测试用例映射 + 红线自检 + 手工复检步骤 |
| `redcheck.mjs` | 全员 | `node redcheck.mjs` 扫红线词/占位/外链，命中就修 |

## 接力口令（每棒做完在下面加一行，下一棒先看这里）

① 完成：WorkBuddy · 2026-12-19 05:00 · 拆包：acceptance.md + PROMPT_main/negative/qoder + DESIGN_SPEC + API_PLAN + TEST_PLAN + redcheck.mjs
② 完成：WorkBuddy（代 Qoder 国内版 · Kimi-K2.7-code 口径）· 2026-12-19 09:55 · server.mjs + lib/rules.mjs（规格换算 / mmToPx / checkPrintSize / 禁用词表 37 条 + SAFE 替换 + guardCopy / 10 样菜 + 一人食套餐 / 2 张 A2 海报 + A3 菜单 + 6 张小红书图文全部自绘 SVG + 3 套海报模板 + 标题自适应 + AI 生成角标 + 元数据 6 字段 + auditAsset 体检 + patchPoster）+ public/index.html（showcase 风格：红墙矩形展窗展品居中 + 窗外标题 / 行动条 + 10 格展品架 + 文案 / 元数据 / 导出三栏 + 换模板 + 禁用词过滤 + PNG 原尺寸栅格化下载 / SVG 下载 + 导出记录 + 手机端）+ package.json + test 13 条全过 + docs/海报与图文规格.md + README + 7 图 + redcheck 0 命中 + impeccable 0 + 已发布 https://shop-poster-46812.app.workbuddy.host/?sharecode=LK53AY7A7O
③ 完成：（dsh 验证后填）
④ 完成：（Qoder 回修后填）
⑤ 完成：（WorkBuddy 收尾后填）

## 本单派活

- 负责：Qoder 国内版 · Kimi-K2.7-code（见 PROMPT_qoder.md）
- 备注：C 级，海报用 qwen-image-3.0-pro 出图
