# #22 老街文创图案设计助手 · 验收用例

> ⏭ **下一棒（2026-12-19 12:27）→ Qoder：老大说「跑 22」就按 `REWORK_qoder.md` 修 4 条文档级缺陷（D1–D4）**：D1 `code/package.json` engines/description → Node ≥22.5；D2 `scripts.test` → `node --test`；D3 README 接口数 11→12；D4 复位说明 → `db.db`。**只改文档/元数据，不改实现与测试断言**。改完重跑 `cd code && node --test`（23/23）+ `npm test`（23/23）+ `node redcheck.mjs --strict`（0 命中），在 ③ 行尾补「返工完成」；随后由 **WorkBuddy 用「应用发布」重发线上**（线上仍是 10:45 旧版）。依据：`REDTEAM.md`（dsh 12:21 复检，结论通过）。

- 发单方：江岸区墨以文化　导师席：T04 文化创意与内容　难度：A · 80 分　截止：12.19（周六）18:00
- 交付物：3 套图案和印刷稿；可复用的工具；现场演示 5 分钟＋5 张关键截图
- 部署：**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）
- 红线（碰一条 0 分）：
  - 只用自有或公有领域素材
  - AI 生成内容加标识
  - 历史建筑表现要尊重原貌

## 验收用例（逐条打勾，现场照这个演）

| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |
|---|---|---|---|---|---|
| 1 | 图案能直接打样 | 35 | 导出图案文件，看是否矢量或 300dpi 够打样 | 01 主界面 | 脚本 3 条 |
| 2 | 3 种产品尺寸正确、带出血 | 25 | 导 3 种尺寸文件，逐个核对成品尺寸与出血 | 02 核心操作 | 脚本 2 条 |
| 3 | 素材来源表完整 | 20 | 看素材来源表，每张图是否都有出处与许可 | 03 结果 / 记录 | 脚本 2 条 |
| 4 | 说明完整 | 20 | 看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全 | 04 手机端 / 细节 | 自查 |
| — | **合计** | **100** | | | |

## 背景（手册原文）

江岸老街故事多，想快速做出一批好卖的文创。

## 素材来源（手册原文）

不提供素材。只用自己拍的、AI 生成的或公有领域的素材。

## 要做什么（手册原文，一条不漏）

1. 输入主题（如黎黄陂路、巴公房子）出 3 套文创图案
2. 自动套到明信片、帆布袋、冰箱贴，出印刷尺寸稿
3. 附素材来源表

## 红线自查

- [x] 只用自有或公有领域素材
      - 怎么保证：`sourceRows()` 内置 5 条来源（建筑形制参考 / 纹样 / 版式 / 配色 / 图案生成），每行有出处与许可，许可白名单 `自绘 / 自有 / 公有领域 / AI 生成`；`POST /api/source` 出处为空、超 80 字、带网址前缀一律 400；成品 SVG 无 `<image>`、无位图、无内嵌字体、无外链；页面无 `img`、无 `@font-face`、无外部 CDN；测试 A3-1 / A3-2 / B1；redcheck 0 命中
- [x] AI 生成内容加标识
      - 怎么保证：三处标识——① 图上角标 `id="aigc-badge"` 色块「AI 生成」（三版每次出图都画，位置在成品内右下）；② 页面三版卡片角标 + 顶栏说明 + 页脚红线句；③ `<metadata id="aigc-meta">` 6 字段 `aigc:true / label:"AI 生成" / generatedBy / source / license / generatedAt`，导出记录也带 `aigc:"AI 生成"`；`redcheck --strict` 必含「AI 生成」通过；测试 B2
- [x] 历史建筑表现要尊重原貌
      - 怎么保证：三个内置主题的层数 / 开间 / 类型写死在 `THEMES[].facade`（不改层数开间），接口只收主题名 / 产品 / 配色 / 版次，没有改形制参数的入口；每个主题带「形制说明」写明「示意性重绘，非测绘图纸，未改变层数 / 开间 / 转角位置」；其他主题一律走通用街巷并写「不对应任何具体建筑」；页脚写明不做变形；测试 B3

## 本单特有交付

- `code/` 可运行（`node server.mjs` → http://127.0.0.1:8787）
- `selftest/` 自测脚本与输出（通过率 X/Y）
- `README.md` 一页说明（用了什么模型、许可证、自测结果、硬件环境）
- `evidence/01..05.png` 五张关键截图（对应上表 5 条验收）
- 手册要求：3 套图案和印刷稿
- 手册要求：可复用的工具

## 本单文件一览（都在 `orders/22/`）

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
② 完成：WorkBuddy（代 Qoder 国际版 · Qwen4-Max 口径）· 2026-12-19 10:45 · code/server.mjs（12 个接口）+ code/lib/studio.mjs（纯函数几何出图：3 主题 × 3 版次 × 4 配色 × 3 产品，毫米→像素、3mm 出血、成品线 / 出血淡层 / 四角裁切线、AI 标识三处、素材来源表 + 体检、形制说明写死）+ code/public/index.html（editions 风格：三版等比例并排 + 尺寸表 + 批注 / 定稿退回 + 来源表 + 导出记录；手机端纵向）+ code/package.json + test 14 条全过（14/14）+ docs/图案与印刷规格.md + README + evidence 7 图 + redcheck 0 命中 + impeccable 0 + 已发布 https://oldstreet-print.app.workbuddy.host/?sharecode=W3CWA6DVMO
③ 完成：dsh · 2026-12-19 12:21 · 终审通过 — node --test 23/23（旧 14 条断言未改）+ redcheck --strict 0 命中（必含「AI 生成」齐全）+ 实机走查全过（三版并排 / 印刷稿 154×106mm 带 8 条角线 / AI 角标 / 印刷预检 / 三产品打包 / 配色点选 / 来源 5 行 / 暗色刷新保留 / 420px 无溢出）；另核：SQLite 迁移 4 条批注原样、原 db.json 保留，重启后批注/导出仍在；坏稿（dpi=150）被预检抓出分辨率 false；形制参数注入无效（floors/bays 被忽略，facade 恒为 3 层 3 开间）；9 张印刷稿 SVG 均含 aigc-badge + aigc-meta + 8 条角线，无 <image>、无位图、无 @font-face；缺陷仅文档漂移（低，见 REDTEAM.md）。线上仍是 10:45 旧版，待 WB 应用发布重发。
④ 完成：Qoder 国际版 · Qwen4-Max · 2026-12-19 12:01 · 产出文件：code/lib/db.mjs（SQLite层）、code/server.mjs、code/public/index.html、code/test/features.test.mjs（新增9条）、code/tools/walkthrough.mjs、README.md、docs/图案与印刷规格.md 增补、selftest/run.log、evidence/01..06 重截+07_dark · node --test 23/23 · redcheck 0 命中 · 实机走查：三版并排/印刷稿154×106+裁切线+AI标识/预检通过/三产品打包清单/配色对比切换/设计说明模板/来源表5行/明暗双主题+刷新保留/420px无溢出 全过 · 新增：node:sqlite六表事务+迁移、印刷预检面板、三产品打包清单、配色实时对比、明暗主题、AI文案(可选过禁词闸,不改形制)、git里程碑提交 · 待 WB 用「应用发布」重发线上版（本会话无该能力；Node需≥22.5）
⑤ 完成：（WorkBuddy 收尾后填）

## 本单派活

- 负责：Qoder 国际版 · Qwen4-Max（见 PROMPT_qoder.md）
- 备注：A 级，文创图案用 qwen-image-3.0-pro
