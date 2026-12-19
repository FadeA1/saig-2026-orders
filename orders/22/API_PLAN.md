# #22 老街文创图案设计助手 · API / 能力接入方案

- 定位：**可选增强**：默认用本地规则/模板就能跑完全流程；配了环境变量才启用在线生成，调不通自动降级，界面不报错、流程不断。
- 本单方案：qwen-image-3.0-pro 生成图案（占位回退）

## 1. 默认（离线模板）模式 —— 必须永远可用

- 不设任何环境变量时：`node server.mjs` 起来就是完整功能，所有生成走本地规则/内置样例。
- 页面右上角显示当前模式：`模板模式` / `在线模式`。
- 测试（`node --test`）必须在**无 Key** 条件下全绿。

## 2. 在线模式（可选）接入规约

- 环境变量（只放服务端，**绝不写进前端/不改 package.json 依赖**）：
  - `LLM_BASE_URL` 默认 `https://llm.markyin.com/v1`（OpenAI 兼容 `/chat/completions`）
  - `LLM_API_KEY` 比赛网关 Key（不设 = 模板模式）
  - `LLM_MODEL` 默认按本单：qwen-image-3.0-pro
  - `LLM_TIMEOUT_MS` 默认 8000
- 服务端加 `POST /api/llm/chat`（或本单对应端点）：`{ messages, temperature }` → 调网关 → `{ ok, text, mode:'online' }`；任何失败（超时/非 200/返回空）→ 立刻返回本地模板结果 + `mode:'fallback'`，**不重试超过 1 次**（网关 429 不重试）。
- 安全：Key 只读 `process.env`；不写到响应、不写日志、不落 `data/db.json`；前端只调本机 `/api/llm/*`，不出现任何网关域名。
- 脱敏：发出去的内容先去标识（不出现真实姓名/手机号/学号/证号），只发必需字段。
- 提示词：系统提示里写清本单红线（同 PROMPT_negative.md），模型输出再做一次禁词过滤。

## 3. 出图（可选）

- 模型：`qwen-image-3.0-pro`（网关），只用于生成示意配图；生成后**一律**：
  - 图片角落加「AI 生成」标识（图上 + 页面 + 元数据字段三处）
  - 元数据：`aigc:true`, `source:"qwen-image-3.0-pro"`, `generatedBy`, `license`
  - 不得用他人肖像/版权元素
- 没 Key 时：用内置 SVG 占位图（同样带标识），功能照常演示。
## 4. 验收要点

- [ ] 无 Key 启动 → 全流程可走、测试全绿
- [ ] 配 Key → 页面出现“在线模式”，调不通时自动回落不报错
- [ ] 前端源码 grep 不到网关域名、Key、`sk-`
