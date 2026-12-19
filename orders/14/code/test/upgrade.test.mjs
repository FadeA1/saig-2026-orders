// #14 升级测试：SQLite / 数据版本 / 源代码链接 / 前后端分离 / 明暗主题 / git 版本管理
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');
const ORDER = path.join(CODE, '..');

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

let proc, port, dbFile, tmpDir;
const API = (m, p, b) => req(port, m, p, b);
const reset = () => API('POST', '/api/reset');

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig14up-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 21000 + Math.floor(Math.random() * 20000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 数据库 ============ */
test('U1 SQLite 数据层：库文件是 .db（不是 JSON），state.storage 自检通过、五张表齐全', async () => {
  assert.ok(fs.existsSync(dbFile.replace(/\.json$/, '.db')), '应有同名 .db 文件');
  assert.ok(!fs.existsSync(dbFile), 'DB_PATH 指向 .json 时也应写 .db（不再写 JSON）');
  const S = (await API('GET', '/api/state')).json;
  assert.equal(S.storage.engine, 'node:sqlite');
  assert.equal(S.storage.ok, true);
  assert.deepEqual(S.storage.tables.slice().sort(), ['meta', 'orders', 'snapshots', 'sources', 'students']);
  assert.equal(S.storage.counts.students, 30);
  assert.equal(S.storage.counts.orders, 245);
  assert.equal(S.storage.journalMode, 'wal');
});

test('U2 旧 db.json 首次启动自动迁移：已有 JSON 的学生/订单进入 SQLite，且原文件不删', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig14mig-'));
  const oldJson = { v: 1, seed: 20261219, createdAt: '2026-12-19T00:00:00.000Z', students: [{ id: 's01', name: '旧数据甲', building: '松风1栋', no: 1 }], orders: [{ id: 'o0001', at: '2026-11-01T00:00:00.000Z', payer: 's01', helper: 's01', completed: true, price: 4, rates: { s01: 5 }, note: '已完成' }], appliedSamples: ['pair'] };
  fs.writeFileSync(path.join(dir, 'db.json'), JSON.stringify(oldJson));
  const p2 = 21000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(p2), DB_PATH: path.join(dir, 'db.json'), LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    assert.ok(await waitUp(p2), '迁移服务没起来');
    const S = await req(p2, 'GET', '/api/state');
    assert.equal(S.json.students.length, 1);
    assert.equal(S.json.students[0].name, '旧数据甲');
    assert.equal(S.json.totalOrders, 1);
    assert.ok(fs.existsSync(path.join(dir, 'db.json')), '旧 db.json 不能被删');
    assert.ok(fs.existsSync(path.join(dir, 'db.db')), '应生成同名 .db');
    assert.equal(S.json.storage.ok, true);
  } finally { child.kill(); await sleep(150); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* 忽略 */ } }
});

/* ============ 数据版本 ============ */
test('U3 数据版本：写盘自动留版（保留近 20 版），可查看、可回滚，回滚前自动存档', async () => {
  await reset();
  const S0 = (await API('GET', '/api/state')).json;
  const v0 = S0.versions[0].n;
  assert.ok(S0.versions.length >= 1, '初始应有至少 1 版');
  assert.ok(S0.versions.length <= 20, '最多保留 20 版');
  const saved = await API('POST', '/api/version/save', { label: '升级测试存档' });
  assert.equal(saved.status, 200);
  assert.equal(saved.json.version, v0 + 1);
  const got = await API('POST', '/api/version/get', { n: saved.json.version });
  assert.equal(got.status, 200);
  assert.equal(got.json.version.label, '升级测试存档');
  assert.equal(got.json.version.data.orders.length, 245);

  // 改一单的评价 → 信用分变化 → 回滚
  const o = S0.recent.find((x) => x.rates && x.completed && x.rates[x.payer] === 5 && !['s03', 's04', 's07'].includes(x.helper) && x.payer !== x.helper);
  assert.ok(o, '应有一条可改的普通单');
  const rated = await API('POST', '/api/rate', { orderId: o.id, stars: 1, by: 'payer' });
  assert.equal(rated.status, 200);
  const S1 = (await API('GET', '/api/state')).json;
  assert.ok(S1.versions.length > S0.versions.length, '写入应自动新增一版');
  assert.equal(S1.recent.find((x) => x.id === o.id).rates[o.payer], 1);

  const back = await API('POST', '/api/version/restore', { n: saved.json.version });
  assert.equal(back.status, 200);
  assert.equal(back.json.restored, saved.json.version);
  assert.ok(back.json.newVersion > saved.json.version, '回滚前应先自动存档成新版本');
  const S2 = (await API('GET', '/api/state')).json;
  assert.equal(S2.recent.find((x) => x.id === o.id).rates[o.payer], 5, '回滚后评分应恢复为 5');
  assert.equal((await API('POST', '/api/version/get', { n: 99999 })).status, 404);
  assert.equal((await API('POST', '/api/version/restore', { n: 99999 })).status, 404);
});

/* ============ 源代码链接 ============ */
test('U4 源代码链接：新增/去重/非法/移除，重启不丢（落 SQLite）', async () => {
  await reset();
  let r = await API('POST', '/api/source', { url: 'https://github.com/example/saig14', label: 'GitHub 仓库' });
  assert.equal(r.status, 200);
  assert.equal(r.json.added.url, 'https://github.com/example/saig14');
  assert.equal(r.json.state.sources.length, 1);
  assert.equal((await API('POST', '/api/source', { url: 'https://github.com/example/saig14', label: 'dup' })).status, 409);
  assert.equal((await API('POST', '/api/source', { url: 'not a url' })).status, 400);
  assert.equal((await API('POST', '/api/source', { url: 'javascript:alert(1)' })).status, 400);
  const s = (await API('GET', '/api/state')).json.sources[0];
  r = await API('POST', '/api/source/remove', { id: s.id });
  assert.equal(r.status, 200);
  assert.equal(r.json.state.sources.length, 0);
  assert.equal((await API('POST', '/api/source/remove', { id: 'nope' })).status, 404);
});

test('U5 重启后 SQLite 数据仍在：源代码链接 / 自定义快照不丢', async () => {
  await reset();
  await API('POST', '/api/source', { url: 'https://gitee.com/example/saig14', label: 'Gitee 仓库' });
  const sv = await API('POST', '/api/version/save', { label: '重启前存档' });
  const v = sv.json.version;
  proc.kill(); await sleep(200);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.ok(await waitUp(port), '重启失败');
  const S = (await API('GET', '/api/state')).json;
  assert.equal(S.sources.length, 1);
  assert.equal(S.sources[0].label, 'Gitee 仓库');
  assert.ok(S.versions.some((x) => x.n === v && x.label === '重启前存档'));
});

/* ============ 前后端分离 ============ */
test('U6 前后端分离：HTML 只做壳（无内联 style/逻辑），CSS/JS 独立成文件经静态路由可取', async () => {
  const html = (await API('GET', '/')).text;
  assert.ok(html.includes('href="styles.css"'), '应外链 styles.css');
  assert.ok(html.includes("import './app.js'"), '应模块加载 app.js');
  assert.ok(!/<style/i.test(html), 'HTML 不应再内联 <style>');
  assert.ok(html.length < 8000, `HTML 应为壳（实际 ${html.length} 字节）`);
  const css = await API('GET', '/styles.css');
  assert.equal(css.status, 200);
  assert.ok(css.text.includes(':root') && css.text.includes('--paper'));
  const js = await API('GET', '/app.js');
  assert.equal(js.status, 200);
  assert.ok(js.text.includes("api('GET', '/api/state')"));
  // API 可跨源调用（前端可独立部署）
  const st = await API('GET', '/api/state');
  assert.equal(st.headers['access-control-allow-origin'], '*');
  const pre = await req(port, 'OPTIONS', '/api/state');
  assert.equal(pre.status, 204);
});

/* ============ 明暗主题 ============ */
test('U7 明暗主题：data-theme 两套变量、三态切换（light→dark→auto）、localStorage 记忆与防闪烁脚本', async () => {
  const html = (await API('GET', '/')).text;
  assert.ok(html.includes('data-theme="light"'), '默认主题标记');
  assert.ok(html.includes('btnTheme'));
  assert.ok(html.includes('saig14-theme'), '有 localStorage 主题键');
  const css = (await API('GET', '/styles.css')).text;
  assert.ok(css.includes(':root[data-theme="dark"]'), '应有深色主题变量');
  assert.ok(css.includes('--paper:#15171c'), '深色背景变量');
  const js = (await API('GET', '/app.js')).text;
  assert.ok(js.includes("light: 'dark', dark: 'auto', auto: 'light'"), '三态循环');
  assert.ok(js.includes('prefers-color-scheme'), '跟随系统偏好');
});

/* ============ 代码版本管理 ============ */
test('U8 代码版本管理：orders/14 是独立 git 仓库且有提交历史；/api/state 带 codeVersions', async () => {
  const gitDir = path.join(ORDER, '.git');
  assert.ok(fs.existsSync(gitDir), 'orders/14 应有 .git');
  const log = execFileSync('git', ['log', '--oneline'], { cwd: ORDER, encoding: 'utf8' });
  assert.ok(log.trim().split(/\r?\n/).length >= 1, '应有提交');
  const S = (await API('GET', '/api/state')).json;
  assert.ok(Array.isArray(S.codeVersions) && S.codeVersions.length >= 1, 'state.codeVersions 应有最近提交');
  assert.ok(S.codeVersions[0].hash && S.codeVersions[0].subject);
});

test('U9 文档：docs/API_接口说明.md 存在且列全升级接口；README 写明升级点', async () => {
  const doc = path.join(ORDER, 'docs', 'API_接口说明.md');
  assert.ok(fs.existsSync(doc), '缺 docs/API_接口说明.md');
  const t = fs.readFileSync(doc, 'utf8');
  for (const k of ['/api/state', '/api/version/save', '/api/version/restore', '/api/version/get', '/api/source']) assert.ok(t.includes(k), `API 文档缺 ${k}`);
  const readme = fs.readFileSync(path.join(ORDER, 'README.md'), 'utf8');
  for (const k of ['SQLite', '前后端分离', '数据版本', '源代码链接', '明暗主题', 'git']) assert.ok(readme.includes(k), `README 缺「${k}」`);
});