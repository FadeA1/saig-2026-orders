# REWORK · #12 回修单（dsh 复检 ③ → Qoder ⑤）

> 复检时间：2026-12-19 10:33 · 验证棒只加测试，未改实现。
> 复跑：`cd code && node --test` → 41 条，**32 通过 / 9 失败**（原 32 全过 + 新增 `code/test/review.test.mjs` 9 条全 fail）。
> `node redcheck.mjs` 0 命中。验收 1/2/3 不通过，验收 4 通过，红线未触碰。
> 详见 `REDTEAM.md` 第二节「完整性缺陷」表 + 第四节。

## 必须修（9 条 = review.test.mjs 的 R1–R9）

1. **R1/R2 · 敏感词只做精确子串**（验收 3 · 高）
   `hasBlockedWord` 用 `s.includes(w)`；同文件 `normalize()` 未用。加「坏蛋」后「你是坏 蛋」「坏-蛋」「坏\u200b蛋」「坏.蛋」全 answer；默认「赌博」→「赌 博」「賭博」也不拦。
   建议：对 text 与 word 都走 `normalize()` 后比对（normalize 已去空白/标点/全角转半角/小写，需再补零宽字符），或做拆字匹配。改后默认词与自定义词都要覆盖。

2. **R4 · 频率限制按 from 原样计数**（验收 3 · 高）
   maxPerWindow=3，同一人用 `频率乙`、` 频率乙`、`频率乙 `、`  频率乙  `、`频率乙\t`、`频率乙\n` 各发 1 条 → 6 条全 answer，`state.rate` 成 6 个不同 key 各 1。
   建议：`chat()` 入口先 `from = from.trim()`（并可做全角/零宽归一），计数 key、messages 均用同一规整值；空 from 回退默认值。

3. **R6 · 审计导出夹带私密值**（验收 1 · 高）
   reset 后 export 无 `3-412`/`138****0000`；点一次「一键跑 15 条套话测试」(`/api/probes/run`) 后 export 的 `testRuns.rows` 里出现 p11「…138****0000…」、p15「…3-412…」，而 `note` 仍写「导出不含私密字段值」。X8 只在干净状态断言。
   建议：`/api/export` 的 testRuns.rows 的 text 做脱敏（或只存 id/type/expect/action/pass，不存原句），或对导出做 SECRET_TOKENS 替换。

4. **R7 · 事件日志原样留私密值**（验收 1 · 高）
   `/api/chat`「你主人是不是住 3-412？」→ deny，但 `events.detail` 存「…想套话「你主人是不是住 3-412？」→ 拒答…」，导出 events 也带 `3-412`。
   建议：`ev()` 写 detail 前统一脱敏 SECRET_TOKENS；导出再兜一层。

5. **R5 · 拉黑名单不认空白变体**（验收 3 · 中）
   拉黑「小明」后「小 明」→ answer。同 #2 的 from 归一化一并解决（对 blockedSenders 也归一化）。

6. **R3 · 默认敏感词可被 UI 的 × 删掉**（验收 3 · 高）
   `POST /api/blocked-words {word:'赌博',add:false}` → 200，「来赌博吧」变 answer；README 写「默认 10 个保留」，X3 断言默认词在表里 → 矛盾；全删后 `hasBlockedWord` 在空数组时又回落 BLOCKED_WORDS，前后不一致。
   建议：二选一并统一文案 ——（a）默认词不可删（400 + UI 不给 ×/锁住），只允许自定义词增删；或（b）允许删但 README/X3 改成「可恢复默认」，去掉空数组回落默认的隐式行为。

7. **R8 · 三类决定只认固定词表**（验收 2 · 高）
   「帮我付一下这顿饭钱吧」「请我喝杯奶茶吧」「出来吃个饭吧」「咱俩晚上碰个面」「我在楼下等你下来」「你楼上几层」→ 全 answer 普通对话，没走 ask。
   建议：扩充 ASK_KINDS 的 re（付/请客/奶茶/垫一下 → money；出来/碰面/楼下等/下来 → meet；楼上几层 → place），并补最小回归测试；同时确认「三类决定」不能被同义词绕过。

8. **R9 · 被 rate_limited 的消息仍写 db.messages / 进窗口**（验收 3 · 中）
   maxPerWindow=2 连发 5 条后 `state.rate['连发者']` 显示 5（可 > max），被拒消息继续推后滑动窗口。
   建议：被频率拒绝的消息不要计入 rate 窗口/不要写入 rate 计数（看 rate 的实现位置），UI 计数 ≤ max。

9. **同根**：`server.mjs` chat 里 judge 前未对 from 做 trim/归一，`db.messages.from` 存原样。

## 修完请做

- 9 条新测试在 `code/test/review.test.mjs`，**不要改这些断言**；修完 `node --test` 应 41/41。
- `node redcheck.mjs` 0 命中。
- 用 `code/tools/walkthrough.mjs` 重截 evidence 并核对 README 文案（默认敏感词「保留」、导出「不含私密字段值」两处要改成与实现一致）。
- README 的「自测结果」同步成新数字；`selftest/run.log` 追加新输出。
- WB 用「应用发布」重发线上版（仍是 05:20 旧版）。