# #14 升级棒发布交接单（给 WorkBuddy 收尾棒）

> dsh · 2026-12-19 11:19 · 本地升级已完成并提交（git `16854be`，仓库 `orders/14/.git`）。
> 需要 WB 做的只剩：**用「应用发布」重发，覆盖旧线上版本** → 核对 → 回填链接。
> 用户已说「开始做」；发布这一步 dsh 没有对应工具，故交接。

## 发什么

- 目录：`C:/Users/liush/WorkBuddy/2026-12-18-21-36-26/orders/14/code`（**code 目录**，不是单号目录）
- 覆盖目标：原 shareLink `https://tuntu-credit.app.workbuddy.host/?sharecode=L7EQXY53JY`（2026-12-19 06:14 发布的旧版）
- 参数沿用上次：`language=node`、`port=8787`、`appName=豚豚互评信用规则`、`domainPrefix=tuntu-credit`、`startCmd="node server.mjs"`、`installCmd=""`（零依赖，零 npm install）
- 运行要求：**Node ≥22.5**（用内置 `node:sqlite`）。若发布沙箱 Node 太低，启动会报 `node:sqlite` 不可用 —— 需告知，这是本版唯一的硬前提。
- 数据：首次启动自动建 `code/data/db.db`（SQLite，表 `students/orders/sources/snapshots/meta`），灌 30 人 / 245 单种子。
- `.gitignore` 已忽略 `code/data/`、`*.db`；发布时**不需要带 `.git`**（无 git 时 `/api/state.codeVersions` 返回 `[]`，页面显示降级提示，不报错，不算缺陷）。若沙箱目录只读导致建库失败，请贴报错回来。

## 这版比线上多了什么（本地已验证）

1. **SQLite 数据层**：`code/lib/db.mjs`（node:sqlite 五表）替换原 db.json；旧 JSON 自动迁移不删原文件。
2. **前后端分离**：`public/index.html` 只做壳（<8KB，无内联 style / 逻辑），`styles.css` + `app.js` 独立；全部走 `/api/*` JSON；带 CORS + OPTIONS。
3. **数据版本管理**：写库自动留快照（近 20 版）；面板可「留一版 / 查看 / 回滚」；接口 `/api/version/save|get|restore`。
4. **源代码链接上传**：`POST /api/source`（http/https 校验、去重 409、非法 400）→ 落 SQLite `sources`，重启不丢；可移除；不抓取、不外发。
5. **明暗主题**：顶栏按钮 `light → dark → auto` 三态循环，`localStorage['saig14-theme']` 记忆 + `prefers-color-scheme` 监听 + 防闪烁脚本；两套 CSS 变量。
6. **代码版本管理（git）**：`orders/14` 独立仓库 4 次提交（基线 → 数据库 → 前后端/主题 → 测试文档）；页面「存储引擎 · 代码版本」卡只读展示最近提交。

## 发布前本地已跑（WB 可复跑）

- `cd code && node --test` → **23/23**（原 14 条 acceptance 原样通过 + 新增 `test/upgrade.test.mjs` 9 条）
- `node redcheck.mjs --strict` → **0 命中**（原有 1 处注释/文档措辞已改写，未改规则）
- 浏览器实测：浅色 → 深色切换生效（`data-theme`/localStorage 同步），证据 `evidence/06_dark.png`
- 手工 smoke：source 增删/去重/非法、version 留一版/查看/回滚、重启后数据仍在

## 发布后核对清单（WB 逐条打勾）

- [ ] 线上 `?sharecode=` 打开 200，页面标题「互评与信用规则 · 信用分账本」
- [ ] 页面底部出现「数据版本 · 快照与回滚」「源代码链接」「存储引擎 · 代码版本（git）」三块（旧线上版没有）
- [ ] 顶栏有「主题：…」按钮，点一下变深色
- [ ] 「存储引擎」行显示 `node:sqlite` + 五张表 + 自检「通过」（说明线上沙箱能建 SQLite 文件）
- [ ] 「源代码链接」贴一个 http/https 地址 → 上传 → 刷新还在 → 移除
- [ ] 「留一版」→ 查看 → 回滚 走一遍
- [ ] `codeVersions` 若为空（沙箱无 .git）→ 显示提示文字，能接受，不算缺陷；如有值更好
- [ ] shareLink 应不变；若有变化，把返回的 shareLink **原样**回填 `README.md` 第 5 行、`orders/进度看板.md` #14 行、`acceptance.md`
- [ ] 线上对照 `evidence/06_dark.png` 是否一致（可选：线上深色截图存 `evidence/06b`）
- [ ] 发布结果回填本文件末尾，并在 `acceptance.md` 接力口令加 ⑤ 行

## 红线提醒

- `redcheck` 的 `信用分.{0,6}(导出|对外查询)` 会命中文案里的相邻词 → 写说明别用「信用分导出/对外查询」连续措辞（已改好，别改回去）。
- 测试 `A3-1` 断言首页 HTML `没有 https?://` 且没有 `<script src=` → 不要在线上注入外链统计脚本；要注入先改测试并记录。
- 信用分只在互助场景内使用，不提供对外查询或下载；`/api/credit/public` 等保持 404。

## 发布结果回填（WB 写）

- 时间：
- shareLink：
- 线上核对：