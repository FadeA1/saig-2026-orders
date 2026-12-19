// 红线 / 反模式扫描：在 orders/08 下运行  node redcheck.mjs
// 扫 code/ 与 README.md（不含 acceptance.md / PROMPT_*.md / TEST_PLAN.md / DESIGN_SPEC.md 自身的说明文字）
import fs from 'node:fs';
import path from 'node:path';

const ROOT = import.meta.dirname;
const SKIP = /(^|[\\/])(node_modules|\.git|data)([\\/]|$)/;
const ONLY_DOC = /^(acceptance|PROMPT_main|PROMPT_negative|PROMPT_qoder|TEST_PLAN|DESIGN_SPEC|API_PLAN|redcheck)\./;

// 基础检查（所有单都开）
const BASE = [
  { re: '\\b(TODO|FIXME)\\b|敬请期待|待补充|lorem ipsum', label: '占位词', flags: 'i' },
  { re: 'https?://(?:cdn|unpkg|cdn\\.jsdelivr|fonts\\.googleapis|fonts\\.gstatic|cdnjs)', label: '外部 CDN', flags: 'i' },
  { re: 'sk-[A-Za-z0-9_-]{16,}', label: '硬编码密钥', flags: '' },
];
// 本单红线 / 禁区（自动生成，命中即失败）
const PATTERNS = [
  {
    "re": "face.?recognition|faceDetection|insightface|facenet|人脸识别|人脸比对|人脸特征|身份比对|face-api|faceapi",
    "label": "人脸识别/身份比对"
  },
  {
    "re": "https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)",
    "label": "外网 URL（本地离线禁止）"
  },
  {
    "re": "奇装异服",
    "label": "禁用词：奇装异服"
  }
];
// 必须出现（收尾扫描时如果 code 还没写不许误报，用 --strict 才查）
const REQUIRED = [
  {
    "re": "待人工复核",
    "label": "结果页须带“待人工复核”角标（公安线）"
  }
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP.test(p)) continue;
    if (e.isDirectory()) walk(p, out);
    else if (/\.(mjs|js|html|css|json|md|txt|svg|py)$/.test(e.name)) out.push(p);
  }
  return out;
}

const STRICT = process.argv.includes('--strict');
const codeDir = path.join(ROOT, 'code');
const files = walk(codeDir).concat(
  fs.existsSync(path.join(ROOT, 'README.md')) ? [path.join(ROOT, 'README.md')] : [],
  fs.existsSync(path.join(ROOT, 'docs')) ? walk(path.join(ROOT, 'docs')) : []
);

let hits = 0;
const rows = [];
let scanned = 0;
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  if (ONLY_DOC.test(path.basename(f))) continue;
  scanned++;
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const p of [...BASE, ...PATTERNS]) {
      const re = new RegExp(p.re, p.flags || '');
      if (re.test(line)) { hits++; rows.push({ f: rel + ':' + (i + 1), label: p.label, text: line.trim().slice(0, 120) }); break; }
    }
  });
}

let missReq = 0;
const all = scanned ? files.filter((f) => !ONLY_DOC.test(path.basename(f))).map((f) => fs.readFileSync(f, 'utf8')).join('\n') : '';
if (REQUIRED.length && !all) {
  console.log('# redcheck #08  code/ 还没有内容（跳过 require 检查）');
} else {
  for (const q of REQUIRED) {
    if (!new RegExp(q.re).test(all)) {
      if (STRICT) { missReq++; console.log('  ✗ [须出现] ' + q.label); }
      else console.log('  ! [待补] ' + q.label + '（收尾用 --strict 复查）');
    }
  }
}
const total = hits + missReq;
console.log('# redcheck #08  scanned ' + scanned + ' files, hits: ' + hits + (missReq ? ', missing: ' + missReq : ''));
for (const r of rows) console.log('  ✗ [' + r.label + '] ' + r.f + '  →  ' + r.text);
if (total) {
  console.log('\n命中 ' + total + ' 处：逐条确认是否真违反红线；误报请在脚本 PATTERNS/REQUIRED 里加豁免并写明理由。');
  process.exitCode = 1;
} else {
  console.log('通过：未命中红线词 / 占位 / 外链 / 硬编码密钥' + (STRICT && REQUIRED.length ? '，必含标记齐全' : '') + '。');
}
