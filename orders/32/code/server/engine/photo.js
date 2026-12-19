// 现场照片识别：把照片里的固定障碍（柱子、墙垛、楼梯、拐角、半圆形结构等）翻译成平面图上的坐标。
// 走 data/opc.json 里配置的视觉模型（也能用 VENUE_VISION_* 环境变量覆盖）。
// 模型只能给估算值，所以每条都带 confidence，界面会注明「待现场复尺」。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function loadVisionConfig(file = path.join(ROOT, 'data', 'opc.json')) {
  let fromFile = {};
  try { fromFile = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { fromFile = {}; }
  const apiKey = String(process.env.VENUE_VISION_KEY || fromFile.apiKey || '');
  const upstream = String(process.env.VENUE_VISION_UPSTREAM || fromFile.upstream || '').replace(/\/$/, '');
  const model = String(process.env.VENUE_VISION_MODEL || fromFile.model || '');
  return { apiKey, upstream, model, configured: Boolean(apiKey && upstream && model) };
}

const TYPES = new Set([
  'pillar', 'wallPier', 'stair', 'fixedCabinet', 'stage', 'column', 'other',
  'corner', 'semicircle', 'roundColumn', 'platform', 'arc', 'curvedWall'
]);
const SHAPES = new Set(['rect', 'circle', 'semicircle', 'poly']);
const FLATS = new Set(['left', 'right', 'top', 'bottom']);

function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
function num(v, fallback = NaN) { const n = Number(v); return Number.isFinite(n) ? n : fallback; }
function r05(n) { return Math.round(n * 20) / 20; }

/** 把模型返回的 obstacle 整理成平面图的包围盒（左上角 x/y 坐标，米）。
 *  - 多数模型给 cx/cy（中心点，米）；老数据给 x/y（左上角）。
 *  - shape: rect（默认）| circle（圆形柱）| semicircle（半圆结构，flat=直边朝向）| poly（拐角/L 形/楼梯的异形轮廓）
 *  - shape=poly 时必须给 points: [[x,y],...]（绝对平面坐标，米），包围盒由 points 算出。
 */
export function normalizeObstacles(list, brief) {
  if (!Array.isArray(list)) return [];
  const W = Number(brief.width) || 18;
  const D = Number(brief.depth) || 12;
  const ceil = Number(brief.ceiling) || 4.5;
  const out = [];
  for (const raw of list.slice(0, 16)) {
    if (!raw || typeof raw !== 'object') continue;
    let shape = SHAPES.has(raw.shape) ? raw.shape : (raw.type === 'roundColumn' || raw.type === 'column' ? 'circle' : 'rect');
    let points = null;
    let cx = num(raw.cx);
    let cy = num(raw.cy);
    // 异形（拐角/L 形/楼梯）只给 points、不给 cx/cy：用轮廓点的重心顶替中心点，别把它丢掉
    if ((!Number.isFinite(cx) || !Number.isFinite(cy)) && Array.isArray(raw.points) && raw.points.length >= 3) {
      const ps = raw.points.map((p) => Array.isArray(p) ? [num(p[0]), num(p[1])] : [num(p && p.x), num(p && p.y)]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
      if (ps.length >= 3) {
        cx = ps.reduce((s, p) => s + p[0], 0) / ps.length;
        cy = ps.reduce((s, p) => s + p[1], 0) / ps.length;
      }
    }
    const hasCenter = Number.isFinite(cx) && Number.isFinite(cy);
    if (!hasCenter) { cx = num(raw.x); cy = num(raw.y); }
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;

    // 任意 w,d 的最大值放宽到 3，楼梯/弧形墙可以更宽；但不能超过场地。
    const maxSide = Math.min(8, W - 0.4, D - 0.4);
    let w = clamp(num(raw.w, 0.6), 0.2, Math.max(0.2, maxSide));
    let d = clamp(num(raw.d, 0.6), 0.2, Math.max(0.2, maxSide));

    if (shape === 'poly' && Array.isArray(raw.points) && raw.points.length >= 3) {
      points = raw.points.slice(0, 24).map((p) => {
        if (Array.isArray(p)) return [num(p[0]), num(p[1])];
        if (p && typeof p === 'object') return [num(p.x), num(p.y)];
        return [NaN, NaN];
      }).map(([px, py]) => [clamp(px, 0.05, W - 0.05), clamp(py, 0.05, D - 0.05)])
        .filter(([px, py]) => Number.isFinite(px) && Number.isFinite(py));
      if (points.length >= 3) {
        const xs = points.map((p) => p[0]);
        const ys = points.map((p) => p[1]);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        out.push({
          id: `ob${out.length + 1}`,
          type: TYPES.has(raw.type) ? raw.type : 'corner',
          shape: 'poly',
          flat: null,
          points: points.map(([px, py]) => [r05(px), r05(py)]),
          label: String(raw.label || raw.type || '现场障碍').slice(0, 16),
          x: r05(clamp(minX, 0.05, Math.max(0.05, W - 0.2))),
          y: r05(clamp(minY, 0.05, Math.max(0.05, D - 0.2))),
          w: r05(clamp(maxX - minX, 0.2, Math.max(0.2, W - 0.1))),
          d: r05(clamp(maxY - minY, 0.2, Math.max(0.2, D - 0.1))),
          h: clamp(num(raw.h, Math.min(3, ceil)), 0.3, ceil),
          confidence: clamp(num(raw.confidence, 0.6), 0, 1),
          evidence: String(raw.evidence || '').slice(0, 120)
        });
        continue;
      }
      shape = 'rect';
    }
    if (shape === 'poly') shape = 'rect';
    if (shape === 'circle') w = d = Math.max(w, d);

    const x = clamp(hasCenter ? cx - w / 2 : cx, 0.05, Math.max(0.05, W - w - 0.05));
    const y = clamp(hasCenter ? cy - d / 2 : cy, 0.05, Math.max(0.05, D - d - 0.05));
    out.push({
      id: `ob${out.length + 1}`,
      type: TYPES.has(raw.type) ? raw.type : 'other',
      shape,
      flat: shape === 'semicircle' ? (FLATS.has(raw.flat) ? raw.flat : 'bottom') : null,
      points: null,
      label: String(raw.label || raw.type || '现场障碍').slice(0, 16),
      x: r05(x),
      y: r05(y),
      w: r05(w),
      d: r05(d),
      h: clamp(num(raw.h, Math.min(3, ceil)), 0.3, ceil),
      confidence: clamp(num(raw.confidence, 0.6), 0, 1),
      evidence: String(raw.evidence || '').slice(0, 120)
    });
  }
  return out;
}

function extractJson(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

export async function analyzeVenuePhoto(brief, { fetchImpl = fetch, config = loadVisionConfig(), timeoutMs = 100000, budgetMs = 260000 } = {}) {
  const started = Date.now();
  if (!brief || !brief.photo) return { ok: false, error: '这个方案没有上传现场照片' };
  if (!config || !config.configured) return { ok: false, error: '本机没配视觉模型，照片没法识别' };
  const m = /^data:image\/[\w.+-]+;base64,(.+)$/s.exec(brief.photo);
  if (!m) return { ok: false, error: '照片数据不是有效图片' };
  const W = brief.width;
  const D = brief.depth;
  const H = brief.ceiling || 4.5;
  const prompt = [
    '你是活动场地勘察助手。这是一张室内空场馆照片，已知场地净尺寸 ' + W + 'm（宽，从左到右）× ' + D + 'm（深，从远端墙到镜头所在的入口墙），层高约 ' + H + 'm。',
    '照片从入口附近朝场地深处拍摄：画面远端是主墙（摆舞台的墙），镜头背后/近处是入口墙。照片里可能已经有可移动的桌椅、舞台桁架、标识牌，忽略它们，只找固定的建筑构件。',
    '注意区分「真障碍」和「场地本身的一部分」：门洞/双开门/卷帘门/墙上装饰字/标识牌/窗帘/墙面开关/消防栓/灯具/顶部梁和灯带/吊顶造型 都不算地面障碍，不要列入；只有从墙面明显凸出、或者独立落地、真正占地面并会妨碍布置的固定结构才算。',
    '如果某个构件只是贴着墙面的门或门套（深度很小），不要当作柜体。拿不准时不要列，或给 confidence 低于 0.4 并在 notes 里说明。',
    '请找出照片里所有固定的、会占地面、影响布置的障碍物，并换算成平面图坐标（米）：',
    '- x / 左墙：0 在最左墙，' + W + ' 在最右墙；y / 主墙：0 在远端主墙，' + D + ' 在入口墙（镜头一侧）。',
    '- 要包含：承重柱、墙垛/包柱、楼梯或台阶（stair）、建筑拐角/斜墙/凸出墙段（corner，可能是 L 形）、固定柜体/配电箱、半圆形或弧形的固定结构（semicircle / arc，例如半圆吧台基座、弧形台阶）、圆形柱（roundColumn）。',
    '- 障碍物的形状用 shape 表示：rect 矩形（方柱、楼梯、柜体），circle 圆形（圆柱），semicircle 半圆（平边朝向用 flat=left|right|top|bottom），poly 不规则/拐角（给 points）。',
    '- 对 rect / circle / semicircle：给 cx,cy = 障碍物中心点（米），w = 左右方向宽度（米），d = 前后方向深度（米），h = 高度（米）。circle 时 w=d=直径；semicircle 时 w,d 是它外接矩形的宽深。',
    '- 对 poly：给 points: [[x,y],...]，是轮廓各拐点的绝对坐标（米），3~12 个点，按顺序围成多边形；同时给 h。',
    '- confidence = 0~1 的把握程度；evidence = 一句话说明照片里凭什么判断。',
    '这是从一张照片的透视关系估算的，允许误差，请按地面落点位置判断坐标。拿不准的要写低 confidence 并在 notes 说明。',
    '',
    '只输出 JSON，不要任何解释、不要 markdown 围栏。格式：',
    '{"isIndoor":true,"summary":"一句话","obstacles":[',
    '{"type":"pillar","shape":"rect","label":"方柱","cx":4.0,"cy":5.0,"w":0.8,"d":0.8,"h":3.4,"confidence":0.8,"evidence":"..."},',
    '{"type":"roundColumn","shape":"circle","label":"圆柱","cx":9.5,"cy":6.2,"w":0.9,"d":0.9,"h":3.4,"confidence":0.7,"evidence":"..."},',
    '{"type":"semicircle","shape":"semicircle","flat":"bottom","label":"半圆台","cx":10,"cy":2.0,"w":3,"d":1.5,"h":0.4,"confidence":0.6,"evidence":"..."},',
    '{"type":"corner","shape":"poly","label":"L形拐角","points":[[1,1],[2.4,1],[2.4,1.5],[1,1.5]],"h":3.0,"confidence":0.6,"evidence":"..."},',
    '{"type":"stair","shape":"rect","label":"台阶","cx":17,"cy":8,"w":3.2,"d":1.5,"h":0.5,"confidence":0.7,"evidence":"..."}',
    '],"notes":"不确定之处"}',
    '最多 16 个。如果照片里确实没有固定障碍物，obstacles 返回 []。'
  ].join('\n');

  // 这个视觉模型偶尔会把 token 预算花在推理上、content 返回空（finish=length），所以失败自动重试。
  let lastError = '模型没给出识别结果';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (Date.now() - started > budgetMs) break;
    let res;
    try {
      res = await fetchImpl(config.upstream + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.apiKey },
        body: JSON.stringify({
          model: config.model,
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + m[1] } }] }],
          max_tokens: 12000,
          temperature: 0.1 + attempt * 0.15
        }),
        signal: AbortSignal.timeout(Math.max(15000, Math.min(timeoutMs, budgetMs - (Date.now() - started))))
      });
    } catch (err) {
      lastError = '照片识别接口超时/连不上：' + (err && err.message ? err.message : err);
      continue;
    }
    if (!res.ok) { lastError = '照片识别接口返回 ' + res.status; continue; }
    let data;
    try { data = await res.json(); } catch { lastError = '照片识别接口返回不是 JSON'; continue; }
    const choice = data && data.choices && data.choices[0];
    const content = choice && choice.message && choice.message.content;
    if (!content) {
      lastError = '模型没给出识别结果（finish=' + (choice && choice.finish_reason) + '，第 ' + (attempt + 1) + ' 次）';
      continue;
    }
    const parsed = extractJson(content);
    if (!parsed) { lastError = '模型返回无法解析成 JSON'; continue; }
    const obstacles = normalizeObstacles(parsed.obstacles || [], brief);
    return {
      ok: true,
      summary: String(parsed.summary || '').slice(0, 200),
      notes: String(parsed.notes || '').slice(0, 400),
      obstacles,
      model: config.model,
      ms: Date.now() - started
    };
  }
  return { ok: false, error: lastError };
}
