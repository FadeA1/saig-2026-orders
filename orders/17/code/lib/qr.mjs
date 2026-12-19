// #17 真·二维码生成器（零依赖纯 JS）：字节模式，纠错等级 M，版本 1–10 自动选版。
// 参考 ISO/IEC 18004 的公开算法结构独立实现：GF(256) Reed-Solomon + 掩码评估。
// 输出 SVG 字符串，手机相机可直接扫。

// ---------- GF(256) ----------
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function rsGenPoly(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], EXP[i]);
      next[j + 1] ^= poly[j];
    }
    poly = next;
  }
  return poly;
}
function rsEncode(data, deg) {
  const gen = rsGenPoly(deg);
  const res = new Array(deg).fill(0);
  for (const b of data) {
    const factor = b ^ res[0];
    res.shift(); res.push(0);
    for (let j = 0; j < deg; j++) res[j] ^= gfMul(gen[j + 1], factor);
  }
  return res;
}

// ---------- 版本参数（纠错等级 M）----------
// [总码字, 每块EC码字, 组1块数, 组1数据码字, 组2块数, 组2数据码字]
const VERSIONS_M = {
  1: [26, 10, 1, 16, 0, 0],
  2: [44, 16, 1, 28, 0, 0],
  3: [70, 26, 1, 44, 0, 0],
  4: [100, 18, 2, 32, 0, 0],
  5: [134, 24, 2, 43, 0, 0],
  6: [172, 16, 4, 27, 0, 0],
  7: [196, 18, 4, 31, 0, 0],
  8: [242, 22, 2, 38, 2, 39],
  9: [292, 22, 3, 36, 2, 37],
  10: [346, 26, 4, 43, 1, 44],
};
const ALIGN_POS = { 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

function dataCapacityBytes(ver) {
  const [, ec, n1, d1, n2, d2] = VERSIONS_M[ver];
  const dataWords = n1 * d1 + n2 * d2;
  const countBits = ver <= 9 ? 8 : 16;
  return Math.floor((dataWords * 8 - 4 - countBits) / 8);
}

export function pickVersion(text) {
  const len = Buffer.byteLength(String(text), 'utf8');
  for (let v = 1; v <= 10; v++) if (len <= dataCapacityBytes(v)) return v;
  throw new Error('内容太长，超出版本 10 容量');
}

// ---------- 位流 ----------
class BitBuf {
  constructor() { this.bits = []; }
  put(val, n) { for (let i = n - 1; i >= 0; i--) this.bits.push((val >>> i) & 1); }
  get length() { return this.bits.length; }
  toBytes() {
    const out = [];
    for (let i = 0; i < this.bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | (this.bits[i + j] || 0);
      out.push(b);
    }
    return out;
  }
}

function buildCodewords(text, ver) {
  const bytes = Buffer.from(String(text), 'utf8');
  const [, ec, n1, d1, n2, d2] = VERSIONS_M[ver];
  const dataWords = n1 * d1 + n2 * d2;
  const bb = new BitBuf();
  bb.put(0b0100, 4); // 字节模式
  bb.put(bytes.length, ver <= 9 ? 8 : 16);
  for (const b of bytes) bb.put(b, 8);
  const cap = dataWords * 8;
  bb.put(0, Math.min(4, cap - bb.length)); // 终止符
  while (bb.length % 8 !== 0) bb.put(0, 1);
  const data = bb.toBytes();
  const pad = [0xec, 0x11];
  let pi = 0;
  while (data.length < dataWords) data.push(pad[pi++ % 2]);
  // 分块 + RS
  const blocks = [];
  let off = 0;
  for (let i = 0; i < n1; i++) { const d = data.slice(off, off + d1); off += d1; blocks.push({ d, e: rsEncode(d, ec) }); }
  for (let i = 0; i < n2; i++) { const d = data.slice(off, off + d2); off += d2; blocks.push({ d, e: rsEncode(d, ec) }); }
  const out = [];
  const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b.e[i]);
  return out;
}

// ---------- 矩阵 ----------
function buildMatrix(ver, codewords) {
  const size = ver * 4 + 17;
  const m = Array.from({ length: size }, () => new Array(size).fill(null)); // null=未填
  const set = (r, c, v) => { m[r][c] = v ? 1 : 0; };
  const finder = (r, c) => {
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
      const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      set(rr, cc, on);
    }
  };
  finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
  // 定时
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  // 对齐（跳过与三个 finder 重叠的：左上 / 右上 / 左下）
  const pos = ALIGN_POS[ver] || [];
  const last = pos[pos.length - 1];
  for (const r of pos) for (const c of pos) {
    const nearTopLeft = r <= 8 && c <= 8;
    const nearTopRight = r <= 8 && c >= last - 2;
    const nearBottomLeft = r >= last - 2 && c <= 8;
    if (nearTopLeft || nearTopRight || nearBottomLeft) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
  }
  // 格式信息占位（先占位，稍后按掩码填）
  const formatCells = [];
  for (let i = 0; i <= 8; i++) { if (i !== 6) formatCells.push([8, i]); }
  for (let i = 0; i <= 7; i++) formatCells.push([8, size - 1 - i]);
  for (let i = 0; i <= 7; i++) formatCells.push([size - 1 - i, 8]);
  for (let i = 0; i <= 8; i++) if (i !== 6) formatCells.push([i, 8]);
  set(size - 8, 8, 1); // 暗模块
  for (const [r, c] of formatCells) if (m[r][c] === null) m[r][c] = 0;
  // 版本信息（v>=7）
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const v = (bits >>> i) & 1;
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, v); set(b, a, v);
    }
  }
  // 数据蛇形填充
  const bits = [];
  for (const b of codewords) for (let i = 7; i >= 0; i--) bits.push((b >>> i) & 1);
  let bi = 0, up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let k = 0; k < size; k++) {
      const r = up ? size - 1 - k : k;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (m[r][c] !== null) continue;
        m[r][c] = bi < bits.length ? bits[bi++] : 0;
      }
    }
    up = !up;
  }
  return { m, size, formatCells };
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r, c) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function formatBits(mask) {
  const data = (0b00 << 3) | mask; // 纠错 M = 00
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

function penalty(m, size) {
  let score = 0;
  // 规则1：同色连续
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (m[r][c] === m[r][c - 1]) { run++; if (run === 5) score += 3; else if (run > 5) score++; }
      else run = 1;
    }
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (m[r][c] === m[r - 1][c]) { run++; if (run === 5) score += 3; else if (run > 5) score++; }
      else run = 1;
    }
  }
  // 规则2：2x2 同色
  for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) {
    const v = m[r][c];
    if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
  }
  // 规则3： finder 样图案
  const pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  const match = (arr, i, pat) => pat.every((v, k) => arr[i + k] === v);
  for (let r = 0; r < size; r++) for (let c = 0; c <= size - 11; c++) {
    const row = m[r];
    if (match(row, c, pat1) || match(row, c, pat2)) score += 40;
  }
  for (let c = 0; c < size; c++) for (let r = 0; r <= size - 11; r++) {
    const col = []; for (let k = 0; k < 11; k++) col.push(m[r + k][c]);
    if (match(col, 0, pat1) || match(col, 0, pat2)) score += 40;
  }
  // 规则4：暗模块比例
  let dark = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += m[r][c];
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

export function qrMatrix(text) {
  const ver = pickVersion(text);
  const codewords = buildCodewords(text, ver);
  const { m, size, formatCells } = buildMatrix(ver, codewords);
  // 功能区掩码（数据区判定）：重建一份功能图
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));
  const markFunc = (r, c) => { if (r >= 0 && c >= 0 && r < size && c < size) isFunc[r][c] = true; };
  for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) { markFunc(dr, dc); markFunc(dr, size - 7 + dc); markFunc(size - 7 + dr, dc); }
  for (let i = 0; i < size; i++) { markFunc(6, i); markFunc(i, 6); }
  const alignPos = ALIGN_POS[ver] || [];
  const alignLast = alignPos[alignPos.length - 1];
  for (const r of alignPos) for (const c of alignPos) {
    if ((r <= 8 && c <= 8) || (r <= 8 && c >= alignLast - 2) || (r >= alignLast - 2 && c <= 8)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) markFunc(r + dr, c + dc);
  }
  for (const [r, c] of formatCells) markFunc(r, c);
  markFunc(size - 8, 8);
  if (ver >= 7) for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); markFunc(a, b); markFunc(b, a); }

  let best = null, bestScore = Infinity, bestMask = 0;
  for (let mask = 0; mask < 8; mask++) {
    const cand = m.map((row) => row.slice());
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (!isFunc[r][c] && MASKS[mask](r, c)) cand[r][c] ^= 1;
    }
    const fb = formatBits(mask);
    // 格式位按标准位置写两份
    const f1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    const f2 = [];
    for (let i = 0; i < 7; i++) f2.push([size - 1 - i, 8]);
    for (let i = 0; i < 8; i++) f2.push([8, size - 8 + i]);
    for (let i = 0; i < 15; i++) {
      const v = (fb >>> i) & 1;
      cand[f1[i][0]][f1[i][1]] = v;
      cand[f2[i][0]][f2[i][1]] = v;
    }
    cand[size - 8][8] = 1;
    const s = penalty(cand, size);
    if (s < bestScore) { bestScore = s; best = cand; bestMask = mask; }
  }
  return { matrix: best, size, version: ver, mask: bestMask };
}

export function qrSvg(text, { scale = 6, margin = 4, dark = '#2a2318', light = '#ffffff', label = '' } = {}) {
  const { matrix, size } = qrMatrix(text);
  const dim = (size + margin * 2) * scale;
  let rects = '';
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    if (matrix[r][c]) rects += `<rect x="${(c + margin) * scale}" y="${(r + margin) * scale}" width="${scale}" height="${scale}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" role="img" aria-label="${label || '二维码'}"><rect width="${dim}" height="${dim}" fill="${light}"/><g fill="${dark}">${rects}</g></svg>`;
}