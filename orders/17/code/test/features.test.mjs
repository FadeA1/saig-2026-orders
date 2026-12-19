// #17 回修新增测试（Qoder ④）：二维码可解码 / SQLite 事务与迁移 / 营收对账 / 推荐禁词 / 主题控件
// 旧 acceptance.test.mjs 的 17 条断言不改。
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { qrMatrix, qrSvg, pickVersion } from '../lib/qr.mjs';
import { Store, resolveDbPath } from '../lib/db.mjs';
import { seed, BANNED } from '../lib/menu.mjs';
import { checkCopy } from '../lib/order.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');

function req(port, method, p, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
      let s = ''; res.setEncoding('utf8'); res.on('data', (c) => (s += c));
      res.on('end', () => { let json = null; try { json = JSON.parse(s); } catch { /* 非 JSON */ } resolve({ status: res.statusCode, json, text: s, headers: res.headers }); });
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUp(port, tries = 80) {
  for (let i = 0; i < tries; i++) { try { const r = await req(port, 'GET', '/api/health'); if (r.status === 200) return true; } catch { /* 未启动 */ } await sleep(100); }
  return false;
}

let proc, port, tmpDir, dbFile;
const API = (m, p, b) => req(port, m, p, b);
before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig17x-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 21000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ---------- 二维码：独立解码路径回环 ---------- */
const ALIGN = { 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const MASKS = [(r, c) => (r + c) % 2 === 0, (r, c) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0, (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];
function decodeQr({ matrix: m, size, version }) {
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));
  const mark = (r, c) => { if (r >= 0 && c >= 0 && r < size && c < size) isFunc[r][c] = true; };
  for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) { mark(dr, dc); mark(dr, size - 7 + dc); mark(size - 7 + dr, dc); }
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  const alignPos = ALIGN[version] || [];
  const alignLast = alignPos[alignPos.length - 1];
  for (const r of alignPos) for (const c of alignPos) {
    if ((r <= 8 && c <= 8) || (r <= 8 && c >= alignLast - 2) || (r >= alignLast - 2 && c <= 8)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) mark(r + dr, c + dc);
  }
  for (let i = 0; i <= 8; i++) { if (i !== 6) { mark(8, i); mark(i, 8); } }
  for (let i = 0; i <= 7; i++) { mark(8, size - 1 - i); mark(size - 1 - i, 8); }
  mark(size - 8, 8);
  if (version >= 7) for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); mark(a, b); mark(b, a); }
  const f1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  let fb = 0; for (let i = 0; i < 15; i++) fb |= m[f1[i][0]][f1[i][1]] << i;
  fb ^= 0x5412;
  const mask = (fb >>> 10) & 7;
  const bits = []; let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let k = 0; k < size; k++) {
      const r = up ? size - 1 - k : k;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (isFunc[r][c]) continue;
        let v = m[r][c]; if (MASKS[mask](r, c)) v ^= 1;
        bits.push(v);
      }
    }
    up = !up;
  }
  const bytes = []; for (let i = 0; i + 8 <= bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; bytes.push(b); }
  // 反交织：v4–v10 的数据码字按块交织存放，先还原连续数据段（块参数与编码器 VERSIONS_M 一致）
  const BLOCKS = { 1: [1, 16, 0, 0], 2: [1, 28, 0, 0], 3: [1, 44, 0, 0], 4: [2, 32, 0, 0], 5: [2, 43, 0, 0], 6: [4, 27, 0, 0], 7: [4, 31, 0, 0], 8: [2, 38, 2, 39], 9: [3, 36, 2, 37], 10: [4, 43, 1, 44] };
  const [n1, d1, n2, d2] = BLOCKS[version];
  const blocks = [];
  for (let i = 0; i < n1; i++) blocks.push({ len: d1, data: [] });
  for (let i = 0; i < n2; i++) blocks.push({ len: d2, data: [] });
  let p = 0;
  const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.len) b.data.push(bytes[p++]);
  const data = blocks.flatMap((b) => b.data);
  const mode = (data[0] >>> 4) & 15;
  const len = version <= 9 ? ((data[0] & 15) << 4) | (data[1] >>> 4) : ((data[0] & 15) << 12) | (data[1] << 4) | (data[2] >>> 4);
  const start = version <= 9 ? 1 : 2;
  const out = [];
  for (let i = 0; i < len; i++) out.push(((data[start + i] << 4) | (data[start + i + 1] >>> 4)) & 255);
  return { mode, text: Buffer.from(out).toString('utf8') };
}

test('X1 二维码回环：多种长度/中文 URL 编码后独立解码还原原文', () => {
  const cases = [
    'http://127.0.0.1:8787/?table=t3',
    'https://example.com/order?table=t8&lang=zh',
    'http://localhost:8787/?table=t1',
    '陶仙居鱼籽炸酱面 · 3 号桌点单 https://example.com/?table=t3',
    'A'.repeat(120),
  ];
  for (const text of cases) {
    const q = qrMatrix(text);
    const d = decodeQr(q);
    assert.equal(d.mode, 4, '字节模式');
    assert.equal(d.text, text, `解码不一致: ${text.slice(0, 30)}`);
  }
});

test('X2 二维码结构：finder/定时/暗模块齐全；SVG 输出合法；桌号非法 400', async () => {
  const { matrix: m, size } = qrMatrix('http://x/?table=t2');
  const finderOK = (r0, c0) => {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const on = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      if (m[r0 + r][c0 + c] !== (on ? 1 : 0)) return false;
    }
    return true;
  };
  assert.ok(finderOK(0, 0) && finderOK(0, size - 7) && finderOK(size - 7, 0));
  assert.equal(m[size - 8][8], 1);
  const svg = qrSvg('http://x/?table=t2');
  assert.ok(svg.startsWith('<svg') && svg.includes('</svg>'));
  const r = await API('GET', '/api/qr?table=t3&base=http://127.0.0.1:' + port);
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /image\/svg/);
  assert.ok(r.text.includes('<svg'));
  assert.equal((await API('GET', '/api/qr?table=t99')).status, 400);
});

test('X3 SQLite 落库：.db 文件真实存在且为 SQLite；JSON 快照同步可读回', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/order', { mode: 'dine', table: 't2', cart: [{ id: 'm01', qty: 1 }] });
  const real = dbFile.replace(/\.json$/, '.db');
  assert.ok(fs.existsSync(real));
  assert.ok(fs.readFileSync(real).subarray(0, 15).toString('utf8').startsWith('SQLite format 3'));
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(disk.orders.length, 1);
  assert.equal(resolveDbPath('/a/db.json', ''), '/a/db.db');
});

test('X4 旧 db.json 自动迁移进 SQLite，原文件保留', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig17mig-'));
  const old = seed();
  old.orders.push({ id: 'A001', no: 1, mode: 'dine', table: 't1', num: '', name: '', note: '', lines: [{ id: 'm01', name: '鱼籽炸酱面', price: 2200, qty: 1, amount: 2200 }], total: 2200, status: 'new', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), timeline: [], timing: null });
  old.seq = 1;
  fs.writeFileSync(path.join(dir, 'db.json'), JSON.stringify(old), 'utf8');
  const store = new Store(path.join(dir, 'db.db'), seed);
  const s = store.load();
  assert.equal(s.orders.length, 1);
  assert.equal(s.orders[0].total, 2200);
  assert.equal(store.getMeta('migratedFrom'), path.join(dir, 'db.json'));
  assert.ok(fs.existsSync(path.join(dir, 'db.json')));
  assert.equal(store.integrity().ok, true);
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('X5 重启不丢单：下单后杀进程重启，订单/菜单改动仍在', async () => {
  await API('POST', '/api/reset');
  const r = await API('POST', '/api/order', { mode: 'pack', num: '88', cart: [{ id: 'm07', qty: 2 }] });
  const id = r.json.order.id;
  await API('POST', '/api/menu/item', { id: 'm02', price: 1900 });
  proc.kill(); await sleep(250);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.ok(await waitUp(port), '重启失败');
  const st = (await API('GET', '/api/state')).json;
  assert.ok(st.orders.some((o) => o.id === id));
  assert.equal(st.menu.find((x) => x.id === 'm02').price, 1900);
  assert.equal(st.integrity.ok, true);
});

test('X6 营收对账：今日营收=订单累加，品类合计=总营收，客单价=营收÷单量；取消单不计', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/order', { mode: 'dine', table: 't1', cart: [{ id: 'm01', qty: 1 }, { id: 'm12', qty: 2 }] }); // 2200+1000=3200
  const r2 = await API('POST', '/api/order', { mode: 'pack', num: '66', cart: [{ id: 'm03', qty: 1 }] }); // 2600
  await API('POST', '/api/order/status', { id: r2.json.order.id, to: 'cancel' });
  const rv = (await API('GET', '/api/revenue')).json.revenue;
  assert.equal(rv.today.orders, 1);
  assert.equal(rv.today.revenue, 3200);
  assert.equal(rv.today.avg, 3200);
  assert.equal(rv.byCat.reduce((s, c) => s + c.amount, 0), rv.today.revenue);
  assert.equal(rv.all.orders, 1);
  const st = (await API('GET', '/api/state')).json;
  assert.deepEqual(st.revenue.today, rv.today);
});

test('X7 今日推荐与搭配建议：无 Key 走模板、文案零禁词、只推在售菜', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/menu/item', { id: 'm01', sold: false }); // 招牌售罄
  const t = await API('POST', '/api/today', {});
  assert.equal(t.status, 200);
  assert.equal(t.json.aiMode, 'template');
  assert.ok(!t.json.picks.includes('m01'), '售罄菜不应被推荐');
  assert.equal(checkCopy(t.json.reply).ok, true);
  const p = await API('POST', '/api/pairing', { cart: [{ id: 'm02', qty: 1 }] });
  assert.equal(p.status, 200);
  assert.ok(p.json.picks.length >= 1);
  assert.equal(checkCopy(p.json.reply).ok, true);
  for (const id of p.json.picks) {
    const st = (await API('GET', '/api/state')).json;
    assert.ok(st.menu.find((x) => x.id === id).sold, '搭配只能推在售');
  }
  const full = await API('POST', '/api/pairing', { cart: [{ id: 'm02', qty: 1 }, { id: 'm07', qty: 1 }, { id: 'm12', qty: 1 }] });
  assert.deepEqual(full.json.picks, [], '面+小菜+饮品齐了不再硬推');
});

test('X8 并发下单不丢单不重号（SQLite 事务 + 串行化），金额逐笔=明细累加', async () => {
  await API('POST', '/api/reset');
  const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => API('POST', '/api/order', { mode: 'dine', table: 't' + ((i % 8) + 1), cart: [{ id: 'm08', qty: 1 }] })));
  assert.ok(rs.every((x) => x.status === 200));
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.orders.length, 12);
  assert.equal(new Set(st.orders.map((o) => o.id)).size, 12);
  assert.equal(st.integrity.ok, true);
  assert.equal(st.integrity.badAmount.length, 0);
  for (const o of st.orders) assert.equal(o.total, o.lines.reduce((s, l) => s + l.price * l.qty, 0));
});

test('X9 首页含主题切换/二维码/营收/推荐控件，无外链；AI 接口无 Key 降级', async () => {
  const r = await req(port, 'GET', '/');
  assert.equal(r.status, 200);
  for (const id of ['btnTheme', 'qrImg', 'revKpis', 'todayBox', 'pairBox', 'chartCat', 'chartHour']) assert.ok(r.text.includes(`id="${id}"`), `缺 ${id}`);
  assert.ok(r.text.includes('data-theme="dark"'));
  assert.ok(r.text.includes('saig17-theme'));
  assert.ok(!/<script[^>]+src="https?:/i.test(r.text));
  const llm = await API('POST', '/api/llm/chat', { messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(llm.json.mode, 'template');
});