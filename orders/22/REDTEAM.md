# REDTEAM · #22 老街文创图案设计助手（Qoder ④ 回修复检）

> 复检：dsh · 2026-12-19 12:10–12:20（Asia/Shanghai）｜ 结论：**通过**（23/23 测试 + redcheck --strict 0 命中 + 导师视角 4/4 + 本地对抗探测无「严重」缺陷）
> 口径：本轮只验证、只写报告 + acceptance 顶部 ③ 行；**未改 code/ 任何实现**；旧 14 条测试断言未改（git 里 diff 为空）。走查重跑产生的 evidence 截图差异已 `git checkout` 还原为 Qoder 12:00 的版本。
> 红队「换一家模型」这一步：本会话环境没有可用的 QW_API_KEY（env 已查，为空），**未调用外部模型**；改用 dsh 自己的本地对抗探测（注入/篡改/异常 DPI/来源注入），并在下文逐条给出实测结果。

## 一、自动层

| 项 | 命令 | 结果 |
|---|---|---|
| 单元/验收测试 | `cd code && node --test` | **23 / 23 通过**（`# tests 23 # pass 23 # fail 0`），1.6s |
| 红线扫描 | 在 `orders/22` 下 `node redcheck.mjs` / `node redcheck.mjs --strict` | **hits: 0**；strict 必含「AI 生成」通过（scanned 11 files） |
| 实机走查 | `BASE_URL=http://127.0.0.1:8796 node code/tools/walkthrough.mjs` | 退出码 0；三版并排 ✓、明信片印刷稿 154×106mm 带 AI 标识 ✓、印刷预检通过 ✓、三产品打包清单 ✓、配色对比 ✓、设计说明模板 ✓、来源表 5 行 ✓、暗色切换+刷新保留 ✓、420px 无溢出 ✓ |
| git | `orders/22` 仓库 | 4 个提交（基线 57d526e → 7d7a964 → adf1943 → fae1480），工作树在验证前干净（除本报告 + acceptance 行） |

注：`package.json` 的 `test` 脚本是 `node --test test/acceptance.test.mjs`（只 14 条，不含 features）；README 写的是 `cd code && node --test`（23 条）—— 命令本身全过；见下方缺陷 D2。

## 二、导师视角 10 分钟（4/4 通过）

1. **图案能直接打样（35）✅** —— 三版是矢量 SVG（viewBox 单位 mm、宽高 @300dpi 像素）；`POST /api/svg` 印刷稿带 4 角 × 2 线 = 8 条裁切线；无 `<image>`、无 data:image、无 @font-face；SVG 里唯一 http 串是 `xmlns` 的 w3.org 命名空间。
2. **3 种产品尺寸正确带出血（25）✅** —— 明信片 154×106（成品 148×100 + 3mm 出血，1819×1252px @300dpi）、帆布袋 346×406（成品 340×400，4087×4795）、冰箱贴 66×86（成品 60×80）。9 张印刷稿（3 版 × 3 产品）逐张核对：都含 `aigc-badge` + `aigc-meta` + `crop-marks`，`"aigc":true`。
3. **素材来源表完整（20）✅** —— state.sources 5 行（s01–s05，含出处/许可/用在哪些版次），sourcesAudit.ok=true；外链出处（https://…、www.…）400，许可白名单外（CC BY-NC）400，合法登记 200 入表。
4. **说明完整（20）✅** —— README 有模型、许可证（MIT）、自测结果（23/23 + redcheck 0）、硬件环境（Node v24.21.0 / Win11 / <100MB 等）；docs 规格文档在。

**三处 AI 标识齐全（重点①）**：图上角标 `aigc-badge`（9/9 印刷稿 + 三版 stage）、页面角标/说明/页脚、`<metadata id="aigc-meta">`（aigc/label/generatedBy/source/license/generatedAt 6 字段，9/9 含 `"aigc":true`）；导出记录 `aigc:"AI 生成"`（实测 /api/export 返回 record.aigc = 'AI 生成'，mode=print）。

**形制不可被请求改（重点②）**：POST `/api/theme` 带 `floors:10,bays:10,facade:{...}` → 200 但 `state.active.theme.facade` 仍是 `{type:'corner',bays:3,floors:3,pat:'arch'}`；POST `/api/theme` 自定义主题名 + floors/bays 99 → 200，主题仍是通用街巷、形制说明未改；POST `/api/svg` 带 floors/bays → 返回 SVG 里无任何 floors/bays 痕迹；`/api/dpi`、`/api/settings` → 404（不能设 DPI）。接口只认主题名/产品/配色/版次/批注/定稿/导出参数。

**素材来源不外链/位图/版权（重点③）**：成品 SVG 无 `<image>`、无位图、无内嵌字体；页面无 `<img>`；来源表 `from` 带 http(s)/www 一律 400；许可白名单 4 类；`checkSource` 有长度上限。

**SQLite 迁移与重启完整性（重点④）**：拿旧版 `code/data/walkthrough-db.json`（1452B、4 条批注、tile 配色、rev2）复制到临时目录 → 首次启动自动建 `db.db`（SQLite 文件头确认）且 notes 4 / theme 巴公房子 / palette tile / rev 2 全保留，**原 db.json 仍存在**（1452B）；新增批注 + 导出 → 重启后 notes 5 / exports 1 / log 4，integrity.ok=true（六表齐、badSize=[]）。重启后批注还在。

**预检能否抓出坏稿**：把临时库的 dpi 改成 150 再启动 → `/api/preflight` 的 `ok:false`，其中「分辨率」项 ok=false detail「150 dpi（低于 300，打样会糊）」；其余 6 项仍 true（因为 auditSvg 按 150dpi 自洽重算，像素数 909×626 与自身 spec 一致——只有分辨率项能抓，合理）。

**其他**：preflight 7 项（3 版体检 + 来源表 + 分辨率 + AI 标识 + 形制）全 true；`/api/packlist` 3 条，auditOk 全 true、aigc='AI 生成'；无 Key → aiMode=template，`/api/copy` 模板模式过禁词闸。

## 三、发现（缺陷表）

| # | 验收条 | 判定 | 缺陷 | 严重度 |
|---|---|---|---|---|
| D1 | 说明/交付（A4、README） | 不通过（文档） | `code/package.json` 的 `engines.node` 仍是 `>=18`、description 也写「零依赖 Node ≥18」，但 `code/lib/db.mjs` 顶部是**静态** `import { DatabaseSync } from 'node:sqlite'` → Node 18–22.4 上 `npm start` 会在 import 阶段直接崩（不是降级）。README 已写 ≥22.5，两处自相矛盾。**建议 Qoder 把 engines 改 `>=22.5`，description 同步，或在 db.mjs 改成可选加载。** | 中 |
| D2 | 说明/自测（A4） | 不通过（文档） | `package.json` 的 `scripts.test` = `node --test test/acceptance.test.mjs`，只跑旧 14 条，不跑新增 9 条 `features.test.mjs`；`npm test` 得到 14/23 而不是 23/23。README 写的 `cd code && node --test` 才是 23/23。**建议改成 `node --test`。** | 低–中 |
| D3 | 说明（A4） | 不通过（文档） | README 末尾「`code/server.mjs`（11 个接口）」：实测路由表 12 条（POST theme/product/palette/edition/note/decision/source/svg/export/preflight/copy + GET packlist），另有 kit 自带的 `/api/state`、`/api/reset`、`/api/health`、`/api/llm/chat`。数字漂移，不影响功能。 | 低 |
| D4 | 说明（A4） | 不通过（文档） | README §九「数据怎么复位」写「停服删 `code/data/db.json`」，但新版权威文件是 `db.db`（含 -wal/-shm），删 json 不重置 SQLite 数据。**建议改为删 `db.db`（及 -wal/-shm）或调用 `POST /api/reset`。** | 低 |

**无「严重」缺陷**：四条验收 4/4 通过；三条红线（自有/公有领域、AI 标识、尊重原貌）证据齐全；旧 14 条断言未改（git 可核）；SQLite 迁移/重启不丢数据实测成立。

**给 Qoder 的回修清单（只改文档/元数据，不动断言）**：D1 `package.json` engines/description → Node ≥22.5（或 db.mjs 懒加载）；D2 `scripts.test` → `node --test`；D3 接口数 11→12（或去掉数字）；D4 复位说明改 `db.db`。修完重跑 `node --test`（23/23）即可，不需要再验实现。

## 四、复检记录（TEST_PLAN §5）

| 轮次 | 时间 | 自动通过 | 红线扫描 | 人工复检 | 红队缺陷 | 结论 |
|---|---|---|---|---|---|---|
| R2 | 2026-12-19 12:21 | 23/23 | 0 命中（--strict 过） | 4/4 | 4 条（文档级，无严重） | **通过**（文档漂移请 Qoder 顺手修） |

> 线上仍是 WB 10:45 旧版，新版需 WB 用「应用发布」重发（本地验证通过，不阻塞）。