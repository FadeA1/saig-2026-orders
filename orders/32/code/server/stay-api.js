// #32 巴公房子住客助手 · 在线模型接入接口（可选增强，OpenAI 兼容 /chat/completions）。
// 规约见 orders/32/API_PLAN.md：
// - 默认无 Key → 模板模式：接口明确返回 503 + mode:'fallback'，页面自动回落本地知识库，全流程不断。
// - 配置 Key 只走服务端环境变量（不写进任何文件、不进响应、不落日志，前端永远看不到 Key/网关域名）。
//   STAY_LLM_API_KEY / STAY_LLM_BASE_URL / STAY_LLM_MODEL（也兼容通用 LLM_* 与旧 OPC_LLM_*）
// - 任何失败只试 1 次，立刻返回 fallback，不重试（429 也不重试）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_BASE_URL = 'https://llm.markyin.com/v1';
const DEFAULT_MODEL = 'kimi-k3.1-pro';
const MAX_MESSAGES = 12;
const MAX_CONTENT = 4000;
const MAX_TOKENS = 1200;

function pick(env, names) {
  for (const n of names) {
    const v = String(env[n] || '').trim();
    if (v) return v;
  }
  return '';
}

export function loadStayConfig({ env = process.env, file = path.join(ROOT, 'data', 'stay.json') } = {}) {
  let fromFile = {};
  try {
    fromFile = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch {
    fromFile = {};
  }
  const apiKey = pick(env, ['STAY_LLM_API_KEY', 'LLM_API_KEY', 'OPC_LLM_KEY']) || String(fromFile.apiKey || '');
  const baseUrl = (pick(env, ['STAY_LLM_BASE_URL', 'LLM_BASE_URL', 'OPC_LLM_UPSTREAM']) || String(fromFile.baseUrl || '') || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const model = pick(env, ['STAY_LLM_MODEL', 'LLM_MODEL', 'OPC_LLM_MODEL']) || String(fromFile.model || '') || DEFAULT_MODEL;
  const timeoutMs = Math.min(30000, Math.max(1000, Number(pick(env, ['STAY_LLM_TIMEOUT_MS', 'LLM_TIMEOUT_MS'])) || 8000));
  return { apiKey, baseUrl, model, timeoutMs, configured: Boolean(apiKey) };
}

function cleanMessages(list) {
  if (!Array.isArray(list)) return null;
  const roles = new Set(['system', 'user', 'assistant']);
  const out = [];
  for (const item of list.slice(0, MAX_MESSAGES)) {
    const role = String(item?.role || '');
    const content = String(item?.content ?? '').slice(0, MAX_CONTENT);
    if (!roles.has(role) || !content.trim()) continue;
    out.push({ role, content });
  }
  return out.length ? out : null;
}

// 对外只暴露“通/不通 + 模型名”，绝不带 apiKey、baseUrl
export function createStayHandler({ sendJson, readJson, env = process.env, configFile, fetchImpl = fetch } = {}) {
  const config = loadStayConfig({ env, file: configFile });

  return async function handleStay(req, res, parts) {
    const [, , resource, action] = parts;
    const method = req.method;

    if ((resource === 'status' || (resource === 'chat' && action === 'status')) && method === 'GET') {
      return sendJson(res, 200, {
        configured: config.configured,
        mode: config.configured ? 'online' : 'template',
        model: config.configured ? config.model : ''
      });
    }

    if (resource === 'chat' && method === 'POST' && !action) {
      const body = await readJson(req);
      const messages = cleanMessages(body.messages);
      if (!messages) return sendJson(res, 400, { ok: false, mode: 'fallback', error: 'messages 不能为空' });
      const pageKeyPresent = String(body.llmKey || '').trim().length > 0;
      if (!config.configured && !pageKeyPresent) {
        return sendJson(res, 503, { ok: false, mode: 'fallback', error: '未配置在线模型（页面上填 Key 或服务端 STAY_LLM_API_KEY），请走本地知识库' });
      }

      // 页面右上「模型设置」里用户自己填的 Key（只存浏览器本机，随请求发到本服务转发，不落盘、不回显、不写日志）
      const userKey = String(body.llmKey || '').trim().slice(0, 200);
      const apiKey = userKey || config.apiKey;
      const model = String(body.llmModel || '').trim().slice(0, 80) || config.model;
      const maxTokens = Math.max(1, Math.min(MAX_TOKENS, Number(body.maxTokens) || 600));
      const temperature = Math.max(0, Math.min(1, Number(body.temperature) || 0.4));
      const startedAt = Date.now();
      let upstream;
      try {
        upstream = await fetchImpl(`${config.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
          signal: AbortSignal.timeout(config.timeoutMs)
        });
      } catch {
        // 超时/网络错误：不重试，直接回落
        return sendJson(res, 504, { ok: false, mode: 'fallback', error: '模型接口超时或不可达，已回落本地知识库' });
      }
      if (!upstream.ok) {
        return sendJson(res, 502, { ok: false, mode: 'fallback', error: `模型接口返回 ${upstream.status}，已回落本地知识库` });
      }
      let data;
      try {
        data = await upstream.json();
      } catch {
        return sendJson(res, 502, { ok: false, mode: 'fallback', error: '模型接口返回内容不是 JSON，已回落本地知识库' });
      }
      const text = String(data?.choices?.[0]?.message?.content ?? '').trim();
      if (!text) return sendJson(res, 502, { ok: false, mode: 'fallback', error: '模型没有给出内容，已回落本地知识库' });
      return sendJson(res, 200, { ok: true, mode: 'online', text, model, ms: Date.now() - startedAt });
    }

    return sendJson(res, 404, { error: '接口不存在' });
  };
}
