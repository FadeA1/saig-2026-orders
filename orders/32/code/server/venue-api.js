import { svgFloorPlan, svgRender } from './engine/venue.js';
import { analyzeVenuePhoto, normalizeObstacles } from './engine/photo.js';

function cleanRates(list) {
  if (!Array.isArray(list)) return null;
  return list
    .filter((r) => r && r.id && r.name)
    .slice(0, 60)
    .map((r) => ({
      id: String(r.id).slice(0, 24),
      group: String(r.group || '物料').slice(0, 8),
      name: String(r.name).slice(0, 30),
      unit: String(r.unit || '项').slice(0, 6),
      price: Math.max(0, Math.round(Number(r.price) * 100) / 100),
      note: String(r.note || '').slice(0, 60)
    }));
}

// 照片分片上传：srv.us 隧道对 >~60KB 的 POST 会重置连接（本地直连没问题）。
// 所以前端把照片切成 ~48KB 的小片逐片 POST，服务端按 uploadId 拼回 data URL。
// 上传会话只在内存里留 30 分钟，拼完即删。
const PHOTO_UPLOADS = new Map();
const PHOTO_TTL = 30 * 60 * 1000;
function gcUploads() {
  const now = Date.now();
  for (const [k, v] of PHOTO_UPLOADS) if (now - v.createdAt > PHOTO_TTL) PHOTO_UPLOADS.delete(k);
}

// 照片识别是慢活（30~120 秒），公网隧道会在 ~2 分钟时掐断长连接。所以改成后台任务：
// POST 立即返回 jobId，前端轮询 GET 直到 done/error；结果写回 brief.photoAnalysis。
const PHOTO_JOBS = new Map();
const PHOTO_JOB_TTL = 20 * 60 * 1000;

export function createVenueHandler({ venue, sendJson, readJson }) {
  function view(project) {
    const built = venue.rebuild(project);
    return { ...built, id: project.id, no: project.no, durationMs: project.durationMs, generatedAt: project.generatedAt };
  }

  return async function handleVenue(req, res, parts) {
    const [, , resource, id, action] = parts;
    const method = req.method;

    if (resource === 'photo-upload') {
      if (method !== 'POST') return sendJson(res, 405, { error: '不支持的请求方法' });
      const body = await readJson(req, 256 * 1024);
      const data = String(body.data || '');
      if (!data || data.length > 200000) return sendJson(res, 400, { error: '照片分片为空或过大' });
      gcUploads();
      if (!id) {
        const uploadId = 'up_' + Math.random().toString(36).slice(2, 12);
        PHOTO_UPLOADS.set(uploadId, { chunks: [data], createdAt: Date.now() });
        return sendJson(res, 201, { uploadId, next: 1, length: data.length });
      }
      const up = PHOTO_UPLOADS.get(id);
      if (!up) return sendJson(res, 404, { error: '上传会话不存在或已过期，请重新提交' });
      const index = Number(body.index);
      if (!Number.isInteger(index) || index < 0 || index > 5000) return sendJson(res, 400, { error: '分片序号无效' });
      up.chunks[index] = data;
      return sendJson(res, 200, { ok: true, index, received: up.chunks.filter(Boolean).length });
    }

    if (resource === 'rates') {
      if (method === 'GET') return sendJson(res, 200, { rates: venue.rates() });
      if (method === 'PATCH') {
        const body = await readJson(req);
        const rates = cleanRates(body.rates);
        if (!rates || !rates.length) return sendJson(res, 400, { error: '价格表不能为空' });
        return sendJson(res, 200, { rates: venue.setRates(rates) });
      }
    }

    if (resource === 'projects') {
      if (!id && method === 'GET') {
        return sendJson(res, 200, {
          projects: venue.projects().map((p) => {
            const built = venue.rebuild(p);
            return {
              id: p.id,
              no: p.no,
              client: p.brief.client,
              venueName: p.brief.venueName,
              activity: p.brief.activity,
              attendees: p.brief.attendees,
              total: built.quote.total,
              ok: built.ok,
              durationMs: p.durationMs,
              generatedAt: p.generatedAt
            };
          })
        });
      }
      if (!id && method === 'POST') {
        // 方案要带现场照片（data URL 可能 0.3~1.5MB），默认 1MB 的请求上限会直接断开，
        // 浏览器只能看到“生成失败”。这里给 5MB 的余量。
        const body = await readJson(req, 5 * 1024 * 1024);
        if (body.brief && body.brief.photoUpload) {
          const up = PHOTO_UPLOADS.get(String(body.brief.photoUpload));
          PHOTO_UPLOADS.delete(String(body.brief.photoUpload));
          if (!up) return sendJson(res, 400, { error: '照片上传已过期，请重新提交照片' });
          if (up.chunks.some((c) => c == null)) return sendJson(res, 400, { error: '照片分片不完整，请重试' });
          const joined = up.chunks.join('');
          if (!joined.startsWith('data:image/')) return sendJson(res, 400, { error: '照片分片拼起来不是图片' });
          body.brief.photo = joined;
        }
        const project = venue.create(body.brief || body);
        return sendJson(res, 201, view(project));
      }
      const project = venue.get(id);
      if (!project) return sendJson(res, 404, { error: '没有这个方案' });
      if (!action && method === 'GET') return sendJson(res, 200, view(project));
      if (action === 'obstacles' && method === 'POST') {
        // 人工校准 / 手动补充现场障碍（照片识别结果可被用户覆盖），保留形状（方/圆/半圆/异形）
        const body = await readJson(req);
        const list = Array.isArray(body.obstacles) ? body.obstacles : [];
        const prev = (project.brief && project.brief.photoAnalysis) || {};
        const built0 = venue.rebuild(project);
        const cleaned = normalizeObstacles(list.slice(0, 24), built0.brief).map((o) => ({ ...o, confidence: 1, evidence: '人工校准确认' }));
        const pa = { summary: prev.summary || '人工标注的现场障碍', notes: prev.notes || '', model: prev.model || 'manual', at: new Date().toISOString(), obstacles: cleaned };
        const updated = venue.updateBrief(id, { photoAnalysis: pa });
        return sendJson(res, 200, { ok: true, photoAnalysis: pa, view: view(updated) });
      }
      if (action === 'photo-analysis') {
        if (method === 'GET') {
          // 轮询任务状态
          const job = PHOTO_JOBS.get(id);
          if (!job) return sendJson(res, 200, { ok: true, pending: false, done: false });
          if (job.status === 'running') return sendJson(res, 200, { ok: true, pending: true, done: false, startedAt: job.startedAt });
          if (job.status === 'error') return sendJson(res, 200, { ok: false, pending: false, done: true, error: job.error });
          return sendJson(res, 200, { ok: true, pending: false, done: true, photoAnalysis: job.photoAnalysis, view: view(venue.get(id)) });
        }
        if (method === 'POST') {
          // 上一次还在跑就直接复用（避免重复花钱）
          let job = PHOTO_JOBS.get(id);
          if (job && job.status === 'running') return sendJson(res, 202, { ok: true, pending: true, jobId: id, startedAt: job.startedAt });
          job = { status: 'running', startedAt: Date.now() };
          PHOTO_JOBS.set(id, job);
          const built = venue.rebuild(project);
          // 后台跑，不 await（响应立刻返回，别让隧道等到断）
          (async () => {
            try {
              const result = await analyzeVenuePhoto(built.brief);
              if (!result.ok) { job.status = 'error'; job.error = result.error; return; }
              const pa = { summary: result.summary, notes: result.notes, model: result.model, at: new Date().toISOString(), obstacles: result.obstacles };
              venue.updateBrief(id, { photoAnalysis: pa });
              job.status = 'done';
              job.photoAnalysis = pa;
              job.ms = result.ms;
            } catch (err) {
              job.status = 'error';
              job.error = '识别出错了：' + (err && err.message ? err.message : err);
            }
            setTimeout(() => { const j = PHOTO_JOBS.get(id); if (j === job) PHOTO_JOBS.delete(id); }, PHOTO_JOB_TTL).unref?.();
          })();
          return sendJson(res, 202, { ok: true, pending: true, jobId: id, startedAt: job.startedAt });
        }
      }
      if (!action && method === 'DELETE') {
        venue.remove(id);
        return sendJson(res, 200, { ok: true });
      }
      if (action === 'plan.svg') {
        const built = venue.rebuild(project);
        const svg = svgFloorPlan({ brief: built.brief, layout: built.layout, quote: built.quote });
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(svg);
      }
      if (action === 'render.svg') {
        const built = venue.rebuild(project);
        const svg = svgRender({ brief: built.brief, layout: built.layout });
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(svg);
      }
    }

    return sendJson(res, 404, { error: '这个接口不存在' });
  };
}
