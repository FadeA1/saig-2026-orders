# 给 WorkBuddy · #11 收尾交付提示词（整段粘贴）

模型：自带 DeepSeek-V4.1-Flash（本工位是把关与出材料，不需要大模型思考）。

---

先读 `orders/11/acceptance.md`、`orders/11/code/`、`orders/11/REDTEAM.md`、`orders/11/selftest/run.log`，然后按顺序收尾，**不新加任何功能**：

**1. 失败项清零检查**
- 若 `REDTEAM.md` 或 `run.log` 有失败项：把每条失败项原文贴进 Qoder，用这句收束：「只修这几条：<逐条>，不顺手重构、不改其他文件；改完重跑 `node --test` 并把通过率发我。」修完让 dsh 重跑一次 `acceptance.test.mjs`。
- 失败项不为 0，不进入下一步。

**2. 跑起来核对**
- 在 `orders/11/code/` 执行 `node server.mjs`，用浏览器预览打开首页，确认三个页面可打开、演示入口能自动跑完一单；把关键页面截图存 `orders/11/evidence/`。

**3. 截 5 张关键图（对应验收条目，命名固定）**
`evidence/01-下单卡.png`（一句话→任务卡）、`02-筛选.png`（B 豚豚按规则筛）、`03-主人确认弹窗.png`、`04-送达互评.png`、`05-协议文档.png`（PROTOCOL.md 的 6 种消息示例）。
每张图必须看到对应验收条目的证据，不是随便截；用浏览器预览截，不要手机拍。

**4. 写 `orders/11/README.md`（一页说明，三段）**
- 是什么 + 一条命令怎么起（硬件：8GB 内存、Node ≥18）
- 用了什么模型、许可证（零依赖，数据全虚构；模型如用到网关写明 ID）、自测结果通过率
- 逐条验收自查表（照抄 acceptance.md 5 行，每行末尾打 ✅/❌ 并附证据文件名）
- 红线自查 4 条全部打勾

**5. 打包**
`orders/11/` 下最终应有：`code/`、`acceptance.md`、`README.md`、`evidence/01..05.png`、`selftest/run.log`、`REDTEAM.md`、`PROTOCOL.md`（在 code 里）。
在 `acceptance.md` 顶部写「④ 完成：WorkBuddy · <时间>」。

**完成标准**：5 张图存在且对应验收条；README 三段齐全；自查 5/5 全勾；红线 4/4 全勾；失败项为 0。做完把 `orders/11/` 文件清单列给我看。