# ③ dsh 验证 + 挑刺提示词（整段粘贴）

模型：终审 **deepseek-v4-pro**；红队挑刺 **qwen3.8-max** 或 **glm-5.4**（换一家，不自评）；造数据 **deepseek-v4.1-flash-1214**。

---

SAIG 比赛订单 **#<单号> <题目>** 写码已完成。先读 `orders/<单号>/acceptance.md`、`orders/<单号>/TEST_PLAN.md`、`orders/<单号>/PROMPT_negative.md`、`orders/<单号>/code/`。你做三件事，**不改 UI 代码，只加测试、只写报告**：

**1. 跑现有测试 + 红线扫描**
- `cd orders/<单号>/code && node --test`，输出原样写入 `orders/<单号>/selftest/run.log`（含命令、时间、通过数/总数）。
- `cd orders/<单号> && node redcheck.mjs --strict`，输出也贴进 `selftest/run.log`；有命中就原样列进 `REDTEAM.md` 的「红线命中」节（命中即阻断，不得忽略）。
- 对照 `orders/复检清单.md` 第 3 节的本单所属线专项，逐条核查（公安线 / 豚豚线 / 小店线 / 文创线 / 活动线 / 社区线）。

**1b. 功能完整性检查（每单都要做）**
对照 acceptance.md 的 3 条「要做什么」和验收用例，逐条抓页面/接口确认真的存在，不是占位、不是空实现、不是只有按钮没后端。把"缺的功能 / 假功能（按钮点了没反应、数据写死）"列进 `REDTEAM.md` 的「完整性缺陷」一节。

**2. 按验收标准补写红队用例**
按 `orders/<单号>/TEST_PLAN.md` 第 1 节的「验收条 ↔ 测试映射」在 `orders/<单号>/code/test/acceptance.test.mjs` 里写 node:test 用例（≥5 条；≥30 分的验收条至少 3 条），每条断言要能对准验收标准里那句话（如"单笔上限 50"→ 51 被拒、50 通过；"四态都跑通"→ 冻结/放款/退回/争议各走一遍断言状态）。`TEST_PLAN.md` 第 1 节列的必测边界（空输入/超长/非法字符/重复提交/刷新数据还在/重启数据不丢/错类型 4xx）也要有用例。

重跑 `node --test`，通过率写进 `run.log`。**通过率不到 100% 就停在这里，不进第 3 步？**——不，照做第 3 步，把失败项交出去。

**3. 红队挑刺（只花 1 次模型调用）**
把 acceptance.md 全文 + `code/` 文件清单与关键代码片段发给 **qwen3.8-max**（或 glm-5.4），提示词：
> 你是 SAIG 比赛 T0x 导师席的验收导师，按这 N 条验收标准给这份实现打分，每条指出是否达标、扣分点、缺什么。只输出缺陷清单，不改代码。

**3b. 界面反模式扫描（本机已装 impeccable，不花模型额度）**
`~/.impeccable/bin/0.1.51/impeccable.exe detect orders/<单号>/code/public`（也可扫 HTML 文件），把 findings 原样贴进 `REDTEAM.md` 的「界面与红线」节；常见会抓：对比度不足 4.5:1、功能文字 <11px、紫粉渐变/霓虹（ai-color-palette）。

输出 `orders/<单号>/REDTEAM.md`：
```
# 红队评审（模型：qwen3.8-max，时间：…）
## 完整性缺陷（占位/假功能/缺功能）
| 功能 | 现状 | 缺什么 | 严重度 |
## 验收挑刺
| 验收条 | 判定 通过/不通过 | 缺陷 | 严重度 |
## 界面与红线
| 项 | 问题 | 严重度 |
```
把可复现的具体缺陷补成测试用例。

**可选·造数据**（本单需要虚拟数据时）：用 `deepseek-v4.1-flash-1214` 生成 acceptance.md 要求的虚拟数据量（如 20 个同学、200 条记录、50 条评价、30 天流水），写进 `code/lib/seed.mjs`，数据里不得含真实个人信息。

**完成标准**：`selftest/run.log` 有通过率 X/Y 与红线扫描结果；`test/acceptance.test.mjs` 已写入；`REDTEAM.md` 已生成（含完整性缺陷 / 验收挑刺 / 界面与红线 / 红线命中）；在 `acceptance.md` 顶部写 `③ 完成：dsh · deepseek-v4-pro + qwen3.8-max · <时间> · 通过率 X/Y`，并把复检记录补进 `TEST_PLAN.md` 第 5 节。**不要自己改 UI 修 bug，只记录，交给下一工位回修。** 过关线：自动测试全过 + 红线 0 命中 + 人工复检 N/N + 红队无“严重”缺陷；没过线不进收尾。