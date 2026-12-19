# #24 文化活动策划和报名助手 · 验收用例

- 发单方：江岸区墨以文化　导师席：T04 文化创意与内容　难度：B · 60 分　截止：12.19（周六）18:00
- 交付物：工具和一套完整样例；现场演示 5 分钟＋5 张关键截图
- 部署：**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）
- 红线（碰一条 0 分）：
  - 报名信息只用于本活动

## 验收用例（逐条打勾，现场照这个演）

| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |
|---|---|---|---|---|---|
| 1 | 策划案可执行 | 35 | 看方案里时间、地点、人员、物料、预算五项是否齐全 | 01 主界面 | 脚本 3 条 |
| 2 | 报名和提醒跑通 | 30 | 现场报名一人，看名单是否出现、提醒是否发出 | 02 核心操作 | 脚本 3 条 |
| 3 | 海报可用 | 20 | 打开海报看尺寸、文案、清晰度是否能直接用 | 03 结果 / 记录 | 脚本 2 条 |
| 4 | 说明完整 | 15 | 看 README 一页说明：模型、许可证、自测结果、硬件环境四项齐全 | 04 手机端 / 细节 | 自查 |
| — | **合计** | **100** | | | |

## 背景（手册原文）

小型文化活动多，每次策划、做海报、收报名都要从头来。

## 素材来源（手册原文）

不提供素材。活动主题自己拟一个江岸本地文化活动。

## 要做什么（手册原文，一条不漏）

1. 输入主题，出策划案、宣传文案、海报
2. 生成报名表和自动提醒
3. 活动后出一页小结

## 红线自查

- [x] 报名信息只用于本活动
      - 怎么保证：① 报名表字段固定只有 称呼 / 联系方式 / 场次 三项（`FORM.collects`），接口层多传的字段（身份证、住址等）直接忽略且不落库，测试断言数据文件里查不到；② 用途声明固定文案「只用于本场活动的报名确认、活动前提醒与现场签到；活动结束 30 天后删除，不用于其他用途，不做二次推送，不提供给第三方」，出现在报名按钮上方、复制报名表文本、`/api/state` 的 `purpose`、ics 的 `DESCRIPTION` 四处；③ 页面名单、`/api/state`、报名接口返回、CSV 导出全部只给脱敏联系方式（手机 `138****0001`、邮箱 `li***@example.com`），完整值只留服务端供现场签到核对；④ 没有二次推送入口，不发短信、不接第三方推送平台（测试扫源码无推送域名 / 无外链）；⑤ 提醒文案不含与活动无关的推广措辞；⑥ 测试 B1 逐条断言。

## 本单特有交付

- `code/` 可运行（`node backend/server.mjs` 或 `npm start` → http://127.0.0.1:8787；`frontend/` 与 `backend/` 分开，前端不直连数据库，走 `/api/*`）
- `selftest/` 自测脚本与输出（通过率 X/Y）
- `README.md` 一页说明（用了什么模型、许可证、自测结果、硬件环境）
- `evidence/01..05.png` 五张关键截图（对应上表 5 条验收）
- 手册要求：工具和一套完整样例

## 本单文件一览（都在 `orders/24/`）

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
② 完成：WorkBuddy（代 Qoder 国内版 · Kimi-K2.7-code 口径）· 2026-12-19 11:45 · 已发布 https://culture-event.app.workbuddy.host/?sharecode=GY3HT4EB2S（sandbox bo6nzjeheqeuc7gv7pcepkf4fnzbiibv5onxx5ia；13:35 重新部署：frontend/ + backend/ 分目录 + /api/source.zip 源码包直链）· backend/lib/planner.mjs（3 主题 + 通用模板 / 策划案五项 / 海报 SVG / 报名校验 / ics / 脱敏 CSV / 一页小结）+ backend/server.mjs（11 路由，含 /api/source.zip 源码包下载）+ frontend/index.html（playbill 节目单：竖脊 + 巨型日期 + 五项 + 流程文案 + 报名表 + 名单 + 提醒 + 海报 + 小结）+ backend/test/acceptance.test.mjs 11/11 + docs/活动策划与报名说明.md + README.md + evidence 9 张；redcheck --strict hits 0；impeccable 0
③ 完成：（dsh 验证后填）
④ 完成：（Qoder 回修后填）
⑤ 完成：（WorkBuddy 收尾后填）

## 本单派活

- 负责：Qoder 国内版 · Kimi-K2.7-code（见 PROMPT_qoder.md）
- 备注：B 级，策划报名
