// #22 回修新增测试（Qoder ④）：SQLite 落库/迁移/重启、印刷预检、打包清单、AI 文案降级与禁词、主题控件
// 旧 acceptance.test.mjs 的 14 条断言不改。
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Store, resolveDbPath } from '../lib/db.mjs';
import { seed, renderPrint, productSpec, auditSvg, sourceRows, auditSources, EDITIONS, PRODUCTS } from '../lib/studio.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');

function req(port, method, p, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
      let s = ''; res.setEncoding('utf8'); res.on('data', (c) => (s += c));
      res.on('end', () => { let json = null; try { json = JSON.parse(s); } catch { /* 非 JSON */ } resolve({ status: res.statusCode, json, text: s }); });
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
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig22x-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 21000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '', LLM_BASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

test('X1 SQLite 落库：.db 为 SQLite；JSON 快照同步；批注/导出/素材分表可读回', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/note', { text: '数据库验证批注', edition: 'A' });
  await API('POST', '/api/source', { name: '我拍的檐口', from: '自拍于老街', license: '自有', what: '檐口细节' });
  await API('POST', '/api/export', { edition: 'A', product: 'postcard', format: 'svg', marks: true, bytes: 1000 });
  const real = dbFile.replace(/\.json$/, '.db');
  assert.ok(fs.existsSync(real));
  assert.ok(fs.readFileSync(real).subarray(0, 15).toString('utf8').startsWith('SQLite format 3'));
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.ok(disk.notes.some((n) => n.text === '数据库验证批注'));
  assert.ok(disk.extras.some((s) => s.name === '我拍的檐口'));
  assert.ok(disk.exports.length >= 1);
  assert.equal(resolveDbPath('/a/db.json', ''), '/a/db.db');
});

test('X2 旧 db.json 自动迁移，原文件保留，明细完整', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig22mig-'));
  const old = seed();
  old.exports.push({ id: 'e001', theme: '巴公房子', edition: 'A', product: 'postcard', format: 'svg', mode: 'print', wMm: 148, hMm: 100, bleed: 3, printW: 154, printH: 106, pxW: 1819, pxH: 1252, dpi: 300, bytes: 100, rev: 1, at: new Date().toISOString(), by: '店主本人', aigc: 'AI 生成' });
  old.seq = 1;
  fs.writeFileSync(path.join(dir, 'db.json'), JSON.stringify(old), 'utf8');
  const store = new Store(path.join(dir, 'db.db'), seed);
  const s = store.load();
  assert.equal(s.exports.length, 1);
  assert.equal(s.notes.length, 3);
  assert.equal(store.getMeta('migratedFrom'), path.join(dir, 'db.json'));
  assert.ok(fs.existsSync(path.join(dir, 'db.json')));
  assert.equal(store.integrity().ok, true);
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('X3 重启不丢：批注/导出/素材登记重启后仍在', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/note', { text: '重启验证', edition: 'B' });
  await API('POST', '/api/export', { edition: 'B', product: 'tote', format: 'svg', marks: true, bytes: 2000 });
  proc.kill(); await sleep(250);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '', LLM_BASE_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.ok(await waitUp(port), '重启失败');
  const st = (await API('GET', '/api/state')).json;
  assert.ok(st.notes.some((n) => n.text === '重启验证'));
  assert.ok(st.exports.some((e) => e.product === 'tote'));
  assert.equal(st.integrity.ok, true);
});

test('X4 印刷预检：三版印刷稿全过体检（尺寸/出血/裁切/AI标识/来源）', async () => {
  await API('POST', '/api/reset');
  const r = await API('POST', '/api/preflight', {});
  assert.equal(r.status, 200);
  const pf = r.json.preflight;
  assert.equal(pf.ok, true);
  assert.ok(pf.items.length >= 6);
  for (const e of EDITIONS) assert.ok(pf.items.some((i) => i.name.includes('版次 ' + e.id) && i.ok));
  assert.ok(pf.items.some((i) => i.name === '素材来源表' && i.ok));
  assert.ok(pf.items.some((i) => i.name === '形制尊重原貌' && i.ok));
});

test('X5 打包清单：三产品尺寸/出血/像素换算正确，逐版 auditSvg 通过', async () => {
  await API('POST', '/api/reset');
  const r = await API('GET', '/api/packlist');
  assert.equal(r.status, 200);
  const pack = r.json.pack;
  assert.equal(pack.length, 3);
  for (const p of pack) {
    const spec = productSpec(p.product, p.dpi);
    assert.equal(p.printW, spec.printW);
    assert.equal(p.printH, spec.printH);
    assert.equal(p.pxW, Math.round((spec.printW / 25.4) * p.dpi));
    assert.equal(p.pxH, Math.round((spec.printH / 25.4) * p.dpi));
    assert.equal(p.bleed, 3);
    assert.equal(p.auditOk, true);
    assert.equal(p.aigc, 'AI 生成');
  }
});

test('X6 AI 文案：无 Key 走模板、零禁词、不生成图像；形制说明不被改写', async () => {
  await API('POST', '/api/reset');
  const d = await API('POST', '/api/copy', { kind: 'design' });
  assert.equal(d.status, 200);
  assert.equal(d.json.mode, 'template');
  assert.ok(d.json.text.includes('出血'));
  const s = await API('POST', '/api/copy', { kind: 'sell' });
  assert.equal(s.json.mode, 'template');
  const banned = ['\u6700\u6b63\u5b97', '\u7b2c\u4e00', '\u9876\u7ea7', '\u6781\u54c1', '\u7597\u6548', '\u529f\u6548'];
  for (const w of banned) assert.ok(!d.json.text.includes(w) && !s.json.text.includes(w), '文案含禁词 ' + w);
  // 文案接口不产生任何导出/图形记录
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.exports.length, 0);
});

test('X7 自定义主题预检：通用街巷声明不对应具体建筑，来源表仍齐全', async () => {
  await API('POST', '/api/reset');
  await API('POST', '/api/theme', { name: '某条巷子' });
  const r = await API('POST', '/api/preflight', {});
  assert.equal(r.json.preflight.ok, true);
  const form = r.json.preflight.items.find((i) => i.name === '形制尊重原貌');
  assert.ok(form.detail.includes('不对应具体建筑'));
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.sourcesAudit.ok, true);
});

test('X8 首页含主题切换/预检/打包/文案/配色对比控件，无外链无渐变', async () => {
  const r = await req(port, 'GET', '/');
  assert.equal(r.status, 200);
  for (const id of ['btnDark', 'btnPreflight', 'btnPack', 'btnCopyDesign', 'btnCopySell', 'palPreview', 'preflightBox', 'packBox']) assert.ok(r.text.includes(`id="${id}"`), `缺 ${id}`);
  assert.ok(r.text.includes('data-theme="dark"'));
  assert.ok(r.text.includes('saig22-theme'));
  assert.ok(!/linear-gradient|radial-gradient/i.test(r.text), '不得有渐变');
  assert.ok(!/<script[^>]+src="https?:/i.test(r.text));
  assert.ok(!/<img/i.test(r.text));
});

test('X9 数据库自检：导出像素=毫米×DPI 换算；并发导出不重号', async () => {
  await API('POST', '/api/reset');
  const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => API('POST', '/api/export', { edition: 'A', product: PRODUCTS[i % 3].id, format: 'svg', marks: true, bytes: 100 + i })));
  assert.ok(rs.every((x) => x.status === 200));
  const st = (await API('GET', '/api/state')).json;
  assert.equal(st.exports.length, 8);
  assert.equal(new Set(st.exports.map((e) => e.id)).size, 8);
  assert.equal(st.integrity.ok, true);
  assert.deepEqual(st.integrity.badSize, []);
});