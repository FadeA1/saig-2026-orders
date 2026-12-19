# 给 DeepSeek Harness · #11 测试与红队提示词（整段粘贴）

模型：`deepseek-v4-pro`（终审）；红队挑刺用 `qwen3.8-max` 或 `glm-5.4`（换一家，不自评）。

---

先读 `orders/11/acceptance.md` 和 `orders/11/code/` 现有代码，然后做三件事，**不要改 UI 代码，只加测试、只写报告**：

**1. 跑现有测试**
在 `orders/11/code/` 执行 `node --test`，把结果原样写入 `orders/11/selftest/run.log`（含命令、时间戳、通过数/总数）。

**2. 按验收标准写红队用例（node:test，放 `orders/11/code/test/acceptance.test.mjs`）**
对照 acceptance.md 的 5 条验收标准，逐条写：
- 全流程：从下单到互评，断言状态依次经过 发单中→协商中→待确认→进行中→已送达→已互评
- 花钱/见面确认：构造跑腿费=10 的单，断言未确认前状态不能越过“待确认”，确认后才能置“进行中”
- 单笔上限：跑腿费=51 被拒，=50 通过
- 协议：6 种消息每个 JSON 必含字段齐全（task_card 含 what/to/byWhen/fee；offer 含 agentId/price；ask_owner 含 reason；confirm 含 price/time/place；done 含 time；rate 含 stars/comment）
- 虚拟积分：扣减/冻结/退回前后余额守恒

**3. 红队挑刺（只花 1 次模型调用）**
把 acceptance.md 全文 + `code/` 文件清单和关键代码片段，发给 `qwen3.8-max`，提示词用：
> 你是 SAIG 比赛 T02 导师席的验收导师，按这 5 条标准给这份实现打分，每条指出是否达标、扣分点、缺什么。只输出缺陷清单，不改代码。

输出 `orders/11/REDTEAM.md`：
```
# 红队评审（模型：qwen3.8-max，时间：…）
| 验收条 | 判定 通过/不通过 | 缺陷 | 严重度 |
```
把挑刺结果里**可复现的具体缺陷**（如“缺超时未接退回提示”）补成对应测试用例。

**完成标准**：`orders/11/selftest/run.log` 有通过率（X/Y）；`test/acceptance.test.mjs` 已写入；`REDTEAM.md` 已生成且列出失败项；在 `acceptance.md` 顶部写「③ 完成：dsh · deepseek-v4-pro + qwen3.8-max · <时间>」。**不要自己改 UI 去修 bug**，只记录，交给下一工位回修。