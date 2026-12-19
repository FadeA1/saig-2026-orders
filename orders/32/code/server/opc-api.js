// OPC 市集摊位页的服务端代理：密钥只留在服务端配置里，页面不带凭据。
// 配置来源：环境变量 OPC_LLM_KEY / OPC_LLM_MODEL / OPC_LLM_UPSTREAM，或 data/opc.json（不提交）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_MESSAGES = 12;
const MAX_CONTENT = 4000;
const TIMEOUT_MS = 20000;
const IMG_TIMEOUT_MS = 120000;
const IMG_MODEL = 'qwen-image-2.0-pro';
const IMG_SIZE = '768x512';
const MAX_PROMPT = 600;

export function loadOpcConfig(file = path.join(ROOT, 'data', 'opc.json')) {
  let fromFile = {};
  try {
    fromFile = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    fromFile = {};
  }
  const apiKey = String(process.env.OPC_LLM_KEY || fromFile.apiKey || '');
  const upstream = String(process.env.OPC_LLM_UPSTREAM || fromFile.upstream || '').replace(/\/$/, '');
  const model = String(process.env.OPC_LLM_MODEL || fromFile.model || '');
  return { upstream, model, apiKey, configured: Boolean(apiKey && upstream && model) };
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

export function createOpcHandler({ sendJson, readJson, configFile, fetchImpl = fetch } = {}) {
  const config = loadOpcConfig(configFile);

  return async function handleOpc(req, res, parts) {
    const [, , resource] = parts;
    const method = req.method;

    if (resource === 'status' && method === 'GET') {
      return sendJson(res, 200, { configured: config.configured, model: config.configured ? config.model : '' });
    }

    if (resource === 'chat' && method === 'POST') {
      const body = await readJson(req);
      const messages = cleanMessages(body.messages);
      if (!messages) return sendJson(res, 400, { error: 'messages 不能为空' });
      if (!config.configured) return sendJson(res, 503, { error: '本机没配模型密钥，页面走本地生成' });

      const maxTokens = Math.max(1, Math.min(1200, Number(body.maxTokens) || 600));
      const temperature = Math.max(0, Math.min(1, Number(body.temperature) || 0.4));
      const startedAt = Date.now();
      let upstreamRes;
      try {
        upstreamRes = await fetchImpl(`${config.upstream}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
          body: JSON.stringify({ model: config.model, messages, temperature, max_tokens: maxTokens }),
          signal: AbortSignal.timeout(TIMEOUT_MS)
        });
      } catch {
        return sendJson(res, 504, { error: '模型接口超时，页面走本地生成' });
      }
      if (!upstreamRes.ok) return sendJson(res, 502, { error: `模型接口返回 ${upstreamRes.status}` });
      let data;
      try {
        data = await upstreamRes.json();
      } catch {
        return sendJson(res, 502, { error: '模型接口返回内容不是 JSON' });
      }
      const text = String(data?.choices?.[0]?.message?.content ?? '');
      if (!text.trim()) return sendJson(res, 502, { error: '模型没给出内容' });
      return sendJson(res, 200, { text, model: config.model, ms: Date.now() - startedAt });
    }

    if (resource === 'image' && method === 'POST') {
      const body = await readJson(req);
      const prompt = String(body.prompt || '').trim().slice(0, MAX_PROMPT);
      if (!prompt) return sendJson(res, 400, { error: 'prompt 不能为空' });
      if (!config.configured) return sendJson(res, 503, { error: '本机没配模型密钥' });

      let upstreamRes;
      try {
        upstreamRes = await fetchImpl(`${config.upstream}/images/generations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
          body: JSON.stringify({ model: IMG_MODEL, prompt, n: 1, size: IMG_SIZE }),
          signal: AbortSignal.timeout(IMG_TIMEOUT_MS)
        });
      } catch {
        return sendJson(res, 504, { error: '配图接口超时' });
      }
      if (!upstreamRes.ok) return sendJson(res, 502, { error: `配图接口返回 ${upstreamRes.status}` });
      let data;
      try {
        data = await upstreamRes.json();
      } catch {
        return sendJson(res, 502, { error: '配图接口返回内容不是 JSON' });
      }
      const url = String(data?.data?.[0]?.url || '');
      const b64 = String(data?.data?.[0]?.b64_json || '');
      if (url) return sendJson(res, 200, { url });
      if (b64) return sendJson(res, 200, { url: 'data:image/png;base64,' + b64 });
      return sendJson(res, 502, { error: '配图接口没给出图片' });
    }

    return sendJson(res, 404, { error: '接口不存在' });
  };
}