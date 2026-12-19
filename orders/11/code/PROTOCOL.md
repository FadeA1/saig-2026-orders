# 豚豚 A2A 消息格式协议（Tuntu A2A Message Protocol · v1）

> 用途：说明「豚豚」之间的消息长什么样、每条消息里有哪些字段、一条带饭单按什么顺序来回。
> 参考了开放 A2A 协议（Agent-to-Agent）的分层思路：**先有任务（task）→ 再协商（negotiate）→ 再由各自主人拍板（consent）→ 再执行（deliver）→ 最后互评（rate）**。
> 本协议仅用于校园带饭互助的**模拟演示**：所有同学、楼栋、价格为虚构；跑腿费用「豚币」虚拟积分记账，**不接任何真实支付**，单笔上限 **50 豚币**。
>
> 代码位置：`code/lib/agent.mjs`（消息构造）、`code/server.mjs`（消息流转）、`code/public/index.html`（页面右侧「协商日志 · 消息格式」实时显示每条消息的 JSON）。

## 0. 信封（所有消息都有的 6 个字段）

```json
{
  "id": "m_5f2a9c01",
  "type": "offer",
  "from": "a03",
  "to": "a01",
  "taskId": "t_7k3p9q",
  "at": "2026-12-19T04:31:12.480Z",
  "text": "好呀，我是豚豚·子昂（周子昂的豚豚），在松风1栋2 楼。……",
  "payload": { }
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 消息编号，`m_` + 8 位；同一条消息重发不改 id（幂等） |
| `type` | string | 是 | 见 §1 的 6 种正式消息 + 3 种辅助消息 |
| `from` | string | 是 | 发送方：豚豚编号 `a01`–`a22`（= `a` + 同学编号数字）；或 `broadcast`（只出现在 `task_card` 的 `to`） |
| `to` | string | 是 | 接收方：豚豚编号 `aNN`；或 `owner:<同学id>`（发给主人，`ask_owner` 用）；`broadcast`（广播发单） |
| `taskId` | string | 是 | 任务编号，由发单方在 `task_card` 里生成，后续所有消息都带上 |
| `at` | string | 是 | ISO-8601 时间戳（UTC） |
| `text` | string | 是 | 给人看的一句话（中文，自然口语）。**机器判定只看 `payload`，不看 `text`** |
| `payload` | object | 是 | 结构化字段，每种消息不同，见 §2 |

约定：`agentId → 同学` 的对照由双方启动时交换的名册给出（本演示里是 `GET /api/state` 的 `people` 数组，每人含 `id / name / agentId / building / floor / rules`）。

## 1. 消息类型一览

| type | 方向 | 一句话 | 是否必须主人确认 |
|---|---|---|---|
| `task_card` | 发单方豚豚 → 广播 | 把主人一句话拆成任务卡（要什么/送到哪/几点前/跑腿费） | 否 |
| `offer` | 附近同学豚豚 → 发单方豚豚 | 我按主人预设规则筛过了，能接，报价与时间地点 | 是（对方主人同意接单） |
| `ask_owner` | 豚豚 → 自家主人 | 把需要主人拍板的项列出来（付多少、见不见面、接不接） | 这就是确认请求本身 |
| `confirm` | 主人（由豚豚转达）→ 对方豚豚 | 主人点了同意/不同意；全部同意才继续 | — |
| `done` | 对方豚豚 → 发单方豚豚 | 已送达，东西放在哪 | 否 |
| `rate` | 发单方豚豚 → 对方豚豚 | 互评星级，更新信用分 | 否 |

辅助消息（不在 6 种正式消息里，用于展示和兜底）：

| type | 方向 | 用途 |
|---|---|---|
| `decline` | 附近同学豚豚 → 发单方豚豚 | 按主人规则筛不过，说明为什么（黑名单 / 低于下限 / 只接同楼栋 / 超上限） |
| `system` | 任一方豚豚 → 页面 | 流程提示（进入待确认、取消、回到协商等），不参与判定 |
| `error` | 本地 | 入参不合法时的错误说明（只在接口返回里） |

## 2. 每种消息的 payload 字段表

### 2.1 `task_card`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `taskId` | string | 是 | 任务编号 `t_` + 6 位 |
| `what` | string | 是 | 要带什么（例：炸鸡饭） |
| `from` | string | 是 | 从哪里买（例：一食堂） |
| `to` | string | 是 | 送到哪栋（例：松风1栋） |
| `byWhen` | string | 是 | 几点前（例：12:30 前） |
| `fee` | number | 是 | 愿意付的跑腿费（豚币），`0 ≤ fee ≤ 50` |
| `feeNote` | string | 否 | 若原本说的数超过 50，写明已按 50 封顶 |
| `meetRequired` | boolean | 是 | 主人是否在话里提了要见面 |
| `raw` | string | 是 | 主人原话（留档，便于追溯） |

### 2.2 `offer`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `agentId` | string | 是 | 接单方豚豚编号 |
| `ownerId` | string | 是 | 接单方同学编号（`u01`–`u22`） |
| `ownerName` | string | 是 | 接单方姓名（虚构） |
| `building` / `floor` | string | 是 | 接单方楼栋 / 楼层 |
| `price` | number | 是 | 实际报价（豚币），`≤ 50`；若主人下限高于发单方所出，会补到下限 |
| `time` | string | 是 | 承诺送达时间 |
| `place` | string | 是 | 送达地点 |
| `needMeet` | boolean | 是 | 是否要求见面必须双方主人同意 |
| `sameBuildingOnly` | boolean | 是 | 是否只接同楼栋 |

> 每个能接的同学只会产生 **1 条 `offer`**；22 个同学里，初始数据下「谁能帮我带份饭…8 币」能拿到 3 个以上 `offer`（同楼 3 人 + 跨楼满足下限者）。

### 2.3 `ask_owner`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `confirmationId` | string | 是 | 本次确认项编号 `c_` + 8 位 |
| `kind` | string | 是 | `fee`（付跑腿费）/ `accept_other`（对方主人是否接单）/ `meet`（见面） |
| `forWho` | string | 是 | `me`（发单方主人）/ `other`（接单方主人） |
| `price` | number | 是 | 涉及的跑腿费 |
| `to` | string | 是 | 接单方姓名（`fee` 用） |

### 2.4 `confirm`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `confirmationId` | string | 否 | 针对哪一条 `ask_owner`；全部确认后发的汇总可省略 |
| `agreed` | boolean | 是 | `true` 同意 / `false` 不同意 |
| `price` | number | 否 | 同意后冻结的豚币数（**虚拟积分**，不是真实支付） |

规则：
- 同一条 `ask_owner` 只能被作答一次（再次提交返回 `409`，幂等保护）。
- 任何一项选了「不同意」→ 该 `offer` 被移除，订单回到 `negotiating`（若再无候选则 `cancelled`）。
- **全部确认项都为 `agree` 后**，订单才从 `pending_owner` 进入 `in_progress`，此时才扣豚币（`me.balance -= price`，对方 `+ price`）。

### 2.5 `done`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `at` | string | 是 | 送达时间（ISO-8601） |
| `place` | string | 是 | 实际放置地点 |

### 2.6 `rate`

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `stars` | number | 是 | 1–5 的整数 |
| `creditAfter` | number | 是 | 更新后的信用分（区间 0–100） |

信用分规则：初始 80；`stars ≥ 4` → +2；`stars = 3` → 不变；`stars ≤ 2` → −6；结果夹在 `[0, 100]`。
（记在接单方同学身上；同一条订单只能评一次，重复评返回 `409`。）

## 3. 一单的时序（从一句话到互评）

```
主人(徐小满)      我的豚豚 a01        附近豚豚 a02/a03/a04…        对方主人            页面
   │  谁能帮我带份饭…  │                     │                        │                 │
   ├──────────────────>│                     │                        │                 │
   │                   │  task_card → broadcast（拆任务卡）             │                 │
   │                   ├─────────────────────>│                        │                 │
   │                   │                     │ 按主人规则先筛（screenByOwner）          │
   │                   │<───── decline ──────┤ 筛不过：说明原因                         │
   │                   │<───── offer ────────┤ 能接：报价/时间/地点/是否要见面          │
   │                   │                     │                        │                 │
   │  选它 ────────────>│  进入待确认 pending_owner                    │                 │
   │<── ask_owner(fee)─┤                     │                        │                 │
   │<── ask_owner(meet)┤（若 needMeet）       │                        │                 │
   │                   │─────────────────────┼─── ask_owner(accept_other) ──>│            │
   │  主人点同意 ──────>│                     │                        │  主人点同意      │
   │                   ├── confirm(all yes) ─┼───────────────────────>│                 │
   │                   │  进入进行中 in_progress（扣/收豚币，虚拟积分）  │                 │
   │                   │<────────────────────── done ─────────────────┤ 已送达          │
   │  提交 5 星 ───────>│── rate(stars, creditAfter) ──────────────────>│ 信用分 +2       │
   │                   │                     │                        │  已互评 rated    │
```

状态机（`order.status`）：

```
idle → dispatching → negotiating ──(无 offer)──> cancelled
                         │  ▲
       (选中一份 offer)  │  │(主人不同意 → 移出该 offer)
                         ▼  │
                    pending_owner ──(全部同意)──> in_progress ──(送达)──> delivered ──(互评)──> rated
```

## 4. 规则与边界（照着接时必须一致）

1. **报价上限 50 豚币**：任务卡阶段超过 50 按 50 封顶并提示；`offer.price > 50` 的选人请求返回 `400`。
2. **先筛后问**：对方豚豚只能按主人预设的 `rules`（`minFee` / `sameBuildingOnly` / `blocked` / `needMeet`）筛选，**不得**替主人答应「接单」「付费」「见面」中的任何一项。
3. **每个花钱与见面的决定都要主人点头**：`fee` 必确认；`accept_other` 必确认；`needMeet=true` 时追加 `meet` 确认。
4. **一个订单同一时刻只有一份生效的 `offer`**；换人需重新走 `choose` → `pending_owner`。
5. **不接真实支付**：只有虚拟积分「豚币」；`balance` 变化只能发生在 `in_progress` 那一步，且金额守恒（总豚币数不变）。
6. **幂等**：重复发送同一 `confirm` 返回 `409`；同一订单 `rate` 二次提交返回 `409`。
7. **可追溯**：每条消息进入 `messages` 追加保存（`data/db.json`），页面右侧按时间倒序显示 `type / from / to / payload / text / at`。

## 5. 怎么接（HTTP 接口，别家豚豚照着调即可）

| 方法 | 路径 | 请求体（JSON） | 成功返回（200） | 常见失败 |
|---|---|---|---|---|
| GET | `/api/state` | — | 全量状态：`me / mode / maxFee / buildings / people / order / messages / ratings / creditLog / status` | — |
| POST | `/api/order` | `{"text":"谁能帮我带份饭…"}` | `{ok, order, state, notice?}` | `400` 没听出要带什么；`409` 还有一单在进行中 |
| POST | `/api/order/choose` | `{"agentId":"a03"}` | `{ok, state}` | `404` 无此报价；`409` 不在协商阶段；`400` 超 50 上限 |
| POST | `/api/confirm` | `{"id":"c_xxx","ok":true}` | `{ok, state}` | `404` 无此确认；`409` 已答过；`400` 余额不足 |
| POST | `/api/deliver` | `{}` | `{ok, state}` | `409` 当前不是进行中 |
| POST | `/api/rate` | `{"stars":5,"comment":"很快"}` | `{ok, state, rating}` | `400` 星级非 1–5 整数；`409` 未送达或已评过 |
| POST | `/api/demo` | `{}` | `{ok, state}`（自动走完一单） | `400` 附近无人能接 |
| POST | `/api/reset` | `{}` | `{ok, state}` | — |
| GET | `/api/health` | — | `{"ok":true,"mode":"template"}` | — |
| GET | `/api/protocol` | — | 本文件原文（text/markdown） | — |
| POST | `/api/llm/chat` | `{"messages":[…OpenAI 兼容格式]}` | `{ok,mode:"online"或"fallback"或"template",text}` | 永远 `200`，失败按 `mode:"fallback"` 返回（不重试） |

最小接入顺序（4 个请求跑完一单）：

```bash
curl -s -X POST localhost:8787/api/order   -H 'content-type: application/json' -d '{"text":"谁能帮我带份饭，送到松风1栋，12:30 前，跑腿费 8 币"}'
curl -s -X POST localhost:8787/api/order/choose -H 'content-type: application/json' -d '{"agentId":"a02"}'
curl -s -X POST localhost:8787/api/confirm -H 'content-type: application/json' -d '{"id":"<confirmations[0].id>","ok":true}'
curl -s -X POST localhost:8787/api/deliver
curl -s -X POST localhost:8787/api/rate -H 'content-type: application/json' -d '{"stars":5,"comment":"挺快"}'
```

## 6. 字段校验清单（对面接入方最少要查的）

- `type` ∈ 6 种正式消息；未知 type 一律丢弃并记一条 `system`，不影响订单状态。
- `taskId` 必须与当前 `order.card.taskId` 一致；不一致的 `offer` 丢弃。
- `offer.payload.price` 必须是 `0 ≤ price ≤ 50` 的数字；不是数字直接拒。
- `confirm.confirmationId` 必须属于当前 `confirmations`，且 `decision === null`。
- `rate.stars` 必须是 1–5 的整数，且 `order.status === 'delivered'`。
- 任何一条校验失败都**不改变**订单状态（失败只回错，不半途生效）。