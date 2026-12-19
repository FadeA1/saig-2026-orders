# REWORK_qoder · #22 第二轮回修单（给 Qoder，直接粘）

> 老大 → Qoder：**跑 22**。依据 = `orders/22/REDTEAM.md`（dsh 2026-12-19 12:21 复检，结论通过，仅 4 条文档级缺陷）。
> 只改下面 4 处 + 重跑验证；**不改实现逻辑、不改测试断言、不动验收表正文**。大约 10 分钟。

## 先看结论（别重做已经过的）

- `cd code && node --test` → **23/23 通过**；`node redcheck.mjs --strict` → **0 命中**；走查全过；SQLite 迁移/重启/坏稿预检/形制注入防护四项实测通过。
- **不要改 `code/` 里任何实现**，尤其不要动 `lib/studio.mjs` 的形制/尺寸/D 标识、不要动 `test/acceptance.test.mjs` 的 14 条旧断言。本轮只修文档与 package 元数据。

## 要改的 4 处（逐条照做）

### D1（中）`code/package.json` 的 Node 版本声明和实际不符
- 现状：`"engines": { "node": ">=18" }`，`description` 里也写「零依赖 Node ≥18」。
- 实际：`code/lib/db.mjs` 顶部**静态** `import { DatabaseSync } from 'node:sqlite'` → Node 18–22.4 启动即 import 崩，不是降级。README 已写 ≥22.5，自相矛盾。
- 改法（二选一，推荐 A）：
  - **A**：`engines.node` 改 `">=22.5"`，`description` 里「Node ≥18」改「Node ≥22.5（内置 node:sqlite）」。
  - **B**：把 `db.mjs` 的 sqlite import 改成运行时可选（`await import` 失败退回 JSON），engines 可留 `>=18`——但动代码需重跑 23 条测试，**不建议本轮做**。
- 验收：`node -e "const p=require('./code/package.json'); console.log(p.engines.node)"` 显示 ≥22.5（A）。

### D2（低–中）`package.json` 的 `scripts.test` 没跑新增 9 条
- 现状：`"test": "node --test test/acceptance.test.mjs"` → `npm test` 只跑旧 14 条；README 写 `cd code && node --test` 才是 23/23。
- 改法：`"test": "node --test"`。
- 验收：`cd code && npm test` 输出 `# tests 23 # pass 23 # fail 0`。

### D3（低）README 接口数写错
- 现状：README 末尾「`code/server.mjs`（**11 个接口**）」。
- 实际：server 路由表 **12 条** 业务 POST/GET（theme/product/palette/edition/note/decision/source/svg/export/preflight/copy + packlist），另有 kit 自带 `/api/state`、`/api/reset`、`/api/health`、`/api/llm/chat`。
- 改法：把「11 个接口」改成「12 个接口（+ kit 自带 state/reset/health/llm）」，或直接去掉数字。

### D4（低）README §九 复位说明指错文件
- 现状：「数据怎么复位？点 `POST /api/reset`，或停服删 `code/data/db.json`」。
- 实际：新版权威存储是 `code/data/db.db`（含 `-wal`/`-shm`），删 json 不重置 SQLite 数据。
- 改法：把「删 `code/data/db.json`」改成「删 `code/data/db.db`（连同 `-wal`/`-shm`）或调 `POST /api/reset`」。

## 改完必须做的验证（把结果贴回来）

1. `cd code && node --test` → 期望 `tests 23 / pass 23 / fail 0`。
2. `cd code && npm test` → 期望同样是 23/23（D2 生效）。
3. 在 `orders/22` 下 `node redcheck.mjs --strict` → 期望 `hits: 0` 且必含「AI 生成」通过。
4. 不改 `acceptance.md` 的表格正文；在顶部 `③ 完成` 行的末尾（或新加一行 `④ 返工` 一行）写：`返工完成：dsh 12:21 REDTEAM 4 条文档级已修（D1 engines/description → Node ≥22.5；D2 npm test → node --test；D3 接口数 11→12；D4 复位 → db.db），23/23 + redcheck 0`。
5. 汇报格式：改了哪几个文件 + 上面 3 条命令的实际输出行 + acceptance 里你加的完成行。

## 边界

- 不碰 `code/test/*.mjs` 的断言（尤其 `acceptance.test.mjs` 的 14 条旧断言一字不改）；可以让 `features.test.mjs` 原样。
- 不碰 `lib/studio.mjs`、`server.mjs` 的业务逻辑；`README.md` 除 D3/D4 两处外可顺手把「Node ≥18」说法一并统一为 ≥22.5（如果别处还有）。
- 做完不用再发 dsh；dsh 若被叫到会按 `REDTEAM.md` 这 4 条核对。

## 参考

- `orders/22/REDTEAM.md`（dsh 复检报告，含 4 条缺陷表与实测数据）
- `orders/22/acceptance.md` 顶部 `③ 完成：… 终审通过 …` 行（dsh 已填）