// #22 老街文创图案设计助手 · 验收测试（node --test）
// 四条验收：图案能直接打样 · 3 种产品尺寸正确带出血 · 素材来源表完整 · 说明完整
// 红线：只用自绘 / 公有领域素材 · AI 生成内容加标识 · 历史建筑按原貌形制（不改层数开间）
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  DPI, BLEED_MM, TODAY, AIGC_LABEL, AIGC_META_FIELDS, ALLOWED_LICENSES, PRODUCTS, EDITIONS, PALETTES, THEMES,
  mmToPx, productSpec, productOf, paletteOf, resolveTheme, renderPrint, auditSvg, sourceRows, checkSource, auditSources, seed, textW,
} from '../lib/studio.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');
const ORDER = path.join(CODE, '..');
const read = (rel) => fs.readFileSync(path.join(ORDER, rel), 'utf8');

function req(port, method, p, body, raw) {
  return new Promise((resolve, reject) => {
    const data = raw !== undefined ? Buffer.from(raw) : (body === undefined ? null : Buffer.from(JSON.stringify(body)));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
      let s = ''; res.setEncoding('utf8'); res.on('data', (c) => (s += c));
      res.on('end', () => { let json = null; try { json = JSON.parse(s); } catch { /* 非 JSON */ } resolve({ status: res.statusCode, json, text: s }); });
    });
    r.on('error', reject); if (data) r.write(data); r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUp(port, tries = 80) {
  for (let i = 0; i < tries; i++) { try { const r = await req(port, 'GET', '/api/health'); if (r.status === 200) return true; } catch { /* 等 */ } await sleep(100); }
  return false;
}

let proc, port, dbFile, tmpDir;
const API = (m, p, b, raw) => req(port, m, p, b, raw);
const reset = () => API('POST', '/api/reset');
const state = async () => (await API('GET', '/api/state')).json;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig22-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 19500 + Math.floor(Math.random() * 300);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: 'ignore' });
  assert.ok(await waitUp(port), '服务没起来');
});
after(() => { try { proc.kill(); } catch { /* 已停 */ } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 清不掉 */ } });

/* ===================== 素材：确定性 ===================== */
test('D1 素材与初始状态（确定性）', () => {
  const a = seed(), b = seed();
  assert.equal(a.theme, '巴公房子');
  assert.equal(a.product, 'postcard');
  assert.equal(a.palette, 'brick');
  assert.equal(a.edition, 'A');
  assert.equal(a.rev, 1);
  assert.equal(a.notes.length, 3);
  assert.deepEqual(a.notes.map((x) => x.id), ['n001', 'n002', 'n003']);
  assert.deepEqual(a.notes.map((x) => x.edition), ['A', 'B', 'C']);
  assert.equal(a.decision, null);
  assert.deepEqual(a.exports, []);
  assert.equal(a.seq, 0);
  assert.equal(a.nseq, 3);
  assert.deepEqual(b.notes, a.notes);
  assert.equal(THEMES.length, 3);
  assert.equal(EDITIONS.length, 3);
  assert.equal(PRODUCTS.length, 3);
  assert.equal(PALETTES.length, 4);
  assert.equal(AIGC_LABEL, 'AI 生成');
  assert.equal(BLEED_MM, 3);
  assert.equal(DPI, 300);
  assert.equal(TODAY, '2026-12-18');
});

/* ===================== 验收 1：图案能直接打样（35） ===================== */
test('A1-1 矢量 SVG 可打样：viewBox 按 mm、像素按 dpi、无位图 / 无外链 / 无内嵌字体', () => {
  for (const th of THEMES) for (const ed of EDITIONS) for (const pal of PALETTES) {
    for (const p of PRODUCTS) {
      const r = renderPrint({ theme: th, editionId: ed.id, product: p.id, palette: pal.id, dpi: 300 });
      const raw = renderPrint({ theme: th, editionId: ed.id, product: p.id, palette: pal.id, dpi: 300, marks: true });
      assert.ok(r.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), `${th.id}/${ed.id}/${pal.id}/${p.id} 不是 SVG`);
      assert.ok(r.svg.includes(`viewBox="0 0 ${r.spec.printW} ${r.spec.printH}"`), 'viewBox 不是含出血的印刷尺寸');
      assert.ok(r.svg.includes(`width="${r.spec.wPx}" height="${r.spec.hPx}"`), 'width/height 不是 @300dpi 像素');
      assert.ok(r.svg.length > 3000, '图案太薄，像空壳');
      assert.ok(!/<image\b|data:image|@font-face|<script\b/i.test(r.svg), '成品里出现位图 / 内嵌字体 / 脚本');
      assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(r.svg), '成品里出现外网地址');
      assert.equal((r.svg.match(/<svg /g) || []).length, 1, '只能有一个根 svg');
      const shapes = (r.svg.match(/<(path|circle|rect|line|polygon|ellipse|text) /g) || []).length;
      assert.ok(shapes >= 25, '图案太简单，图形元素不足：' + shapes);
      // 预览稿不带裁切线；印刷稿四角 8 条线
      assert.ok(!r.svg.includes('crop-marks'), '预览稿不应带裁切线');
      assert.ok(raw.svg.includes('crop-marks'), '印刷稿缺裁切线');
      assert.equal((raw.svg.match(/<line /g) || []).length - (r.svg.match(/<line /g) || []).length, 8, '四角裁切线应为 8 条');
      assert.equal(auditSvg(r.svg, r.spec, false).ok, true, auditSvg(r.svg, r.spec, false).errs.join('；'));
      assert.equal(auditSvg(raw.svg, raw.spec, true).ok, true, auditSvg(raw.svg, raw.spec, true).errs.join('；'));
    }
  }
});

test('A1-2 尺寸公式与边界：300dpi 换算、三产品印刷尺寸、非法参数拦截', () => {
  assert.equal(mmToPx(25.4, 300), 300);
  assert.equal(mmToPx(148, 300), 1748);
  const pc = productSpec('postcard', 300), tote = productSpec('tote', 300), mg = productSpec('magnet', 300);
  assert.deepEqual([pc.wMm, pc.hMm, pc.bleed, pc.printW, pc.printH], [148, 100, 3, 154, 106]);
  assert.deepEqual([tote.wMm, tote.hMm, tote.bleed, tote.printW, tote.printH], [340, 400, 3, 346, 406]);
  assert.deepEqual([mg.wMm, mg.hMm, mg.bleed, mg.printW, mg.printH], [60, 80, 3, 66, 86]);
  assert.deepEqual([pc.wPx, pc.hPx], [Math.round(154 / 25.4 * 300), Math.round(106 / 25.4 * 300)]);
  assert.deepEqual([mg.wPx, mg.hPx], [780, 1016]);
  // dpi 变化 → 像素随动，mm 不变
  const p150 = productSpec('postcard', 150);
  assert.equal(p150.wPx, Math.round(154 / 25.4 * 150));
  assert.equal(p150.printW, 154);
  // 非法输入
  assert.equal(productSpec('cup', 300), null);
  assert.equal(productOf('cup'), null);
  assert.equal(paletteOf('purple'), null);
  assert.throws(() => renderPrint({ theme: '巴公房子', editionId: 'D', product: 'postcard', palette: 'brick' }), /版次/);
  assert.throws(() => renderPrint({ theme: '巴公房子', editionId: 'A', product: 'cup', palette: 'brick' }), /产品/);
  assert.throws(() => renderPrint({ theme: '巴公房子', editionId: 'A', product: 'postcard', palette: 'pink' }), /配色/);
  // 非内置主题 → 通用街巷（自定义），形制说明写「不对应任何具体历史建筑」
  const c = resolveTheme('我家楼下的小卖部');
  assert.equal(c.custom, true);
  assert.equal(c.kind, 'custom');
  assert.match(c.form, /不对应任何具体建筑/);
  const r = renderPrint({ theme: c, editionId: 'A', product: 'postcard', palette: 'brick' });
  assert.equal(auditSvg(r.svg, r.spec, false).ok, true);
  assert.ok(r.svg.includes('我家楼下的小卖部'));
  // 文字宽度估算：中文 1em，西文 0.58em
  assert.equal(textW('巴公', 10), 20);
  assert.ok(Math.abs(textW('AB', 10) - 11.6) < 1e-6);
});

test('A1-3 24 组变体（3 主题 × 3 版次 × 4 配色 × 明信片）都不同且都过检；每版三产品都不同', () => {
  const seen = new Set();
  for (const th of THEMES) for (const ed of EDITIONS) for (const pal of PALETTES) {
    const r = renderPrint({ theme: th, editionId: ed.id, product: 'postcard', palette: pal.id });
    assert.equal(auditSvg(r.svg, r.spec, false).ok, true);
    assert.ok(!seen.has(r.svg), `${th.id}/${ed.id}/${pal.id} 与之前完全相同`);
    seen.add(r.svg);
  }
  for (const ed of EDITIONS) {
    const xs = PRODUCTS.map((p) => renderPrint({ theme: '巴公房子', editionId: ed.id, product: p.id, palette: 'brick' }));
    assert.equal(new Set(xs.map((x) => x.svg)).size, 3);
    for (const x of xs) assert.ok(x.svg.includes('AI 生成'));
  }
  // 三版不是同一张图
  const a = renderPrint({ theme: '巴公房子', editionId: 'A', product: 'postcard', palette: 'brick' });
  const b = renderPrint({ theme: '巴公房子', editionId: 'B', product: 'postcard', palette: 'brick' });
  const c = renderPrint({ theme: '巴公房子', editionId: 'C', product: 'postcard', palette: 'brick' });
  assert.ok(a.svg !== b.svg && b.svg !== c.svg && a.svg !== c.svg);
  assert.ok(b.svg.includes('pattern-field'), 'B 版应是满版纹样');
  assert.ok(c.svg.includes('rotate(-7'), 'C 版应有斜方印');
  assert.ok(a.svg.includes('crop-marks') === false);
});

/* ===================== 验收 2：3 种产品尺寸正确、带出血（25） ===================== */
test('A2-1 尺寸稿逐个核对：成品 / 出血 / 印刷 / 像素 / 导出一致', async () => {
  await reset();
  for (const p of PRODUCTS) {
    const r = await API('POST', '/api/product', { id: p.id });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const sp = productSpec(p.id, 300);
    assert.equal(sp.wMm, p.wMm); assert.equal(sp.hMm, p.hMm); assert.equal(sp.bleed, 3);
    assert.equal(sp.printW, p.wMm + 6); assert.equal(sp.printH, p.hMm + 6);
    assert.equal(sp.wPx, Math.round((p.wMm + 6) / 25.4 * 300));
    const st = await state();
    assert.equal(st.active.product, p.id);
    for (const ed of ['A', 'B', 'C']) {
      const s = st.stage[ed].spec;
      assert.equal(s.printW, sp.printW); assert.equal(s.printH, sp.printH);
      assert.equal(s.wPx, sp.wPx); assert.equal(s.hPx, sp.hPx);
      assert.ok(st.stage[ed].svg.includes(`viewBox="0 0 ${sp.printW} ${sp.printH}"`));
      assert.ok(st.stage[ed].svg.includes(`data-trim-w="${p.wMm}"`));
    }
    const svg = await API('POST', '/api/svg', { edition: 'A', product: p.id, marks: true });
    assert.equal(svg.status, 200);
    assert.equal(svg.json.spec.printW, sp.printW);
    assert.ok(svg.json.svg.includes('crop-marks'));
    assert.equal(auditSvg(svg.json.svg, svg.json.spec, true).ok, true);
    // 记一条导出
    const ex = await API('POST', '/api/export', { edition: 'A', product: p.id, format: 'png', bytes: 123456 });
    assert.equal(ex.status, 200);
    assert.equal(ex.json.record.wMm, p.wMm); assert.equal(ex.json.record.hMm, p.hMm);
    assert.equal(ex.json.record.bleed, 3); assert.equal(ex.json.record.pxW, sp.wPx);
    assert.equal(ex.json.record.aigc, 'AI 生成'); assert.equal(ex.json.record.dpi, 300);
  }
  const st = await state();
  assert.equal(st.exports.length, 3);
  assert.deepEqual(st.exports.map((x) => x.id).sort(), ['e001', 'e002', 'e003']);
  // 非法产品 / 版次
  for (const b of [{ id: 'cup' }, { id: '' }, { id: null }, { id: 123 }]) {
    const r = await API('POST', '/api/product', b);
    assert.equal(r.status, 400);
  }
  assert.equal((await API('POST', '/api/export', { edition: 'D', product: 'postcard' })).status, 400);
  assert.equal((await API('POST', '/api/export', { edition: 'A', product: 'cup' })).status, 400);
  assert.equal((await API('POST', '/api/svg', { edition: 'Z', product: 'postcard' })).status, 400);
});

test('A2-2 出血在图上真看得见：出血淡层铺满四边、成品线 = 成品尺寸、裁切线贴成品线', () => {
  const r = renderPrint({ theme: '巴公房子', editionId: 'A', product: 'postcard', palette: 'brick', guides: true, marks: true });
  const s = r.svg;
  // 出血淡层 4 条 rect（宽 = printW 的上下 + 高 = printH 的左右）
  const tint = s.slice(s.indexOf('<g id="bleed-tint"'), s.indexOf('</g>', s.indexOf('<g id="bleed-tint"')));
  assert.equal((tint.match(/<rect /g) || []).length, 4, '出血淡层应为 4 条');
  assert.ok(tint.includes(`width="154"`), '上下出血条应为印刷宽 154');
  assert.ok(tint.includes(`height="106"`), '左右出血条应为印刷高 106');
  // 成品线虚线框
  const tg = s.slice(s.indexOf('<rect id="trim-guide"'));
  assert.ok(tg.startsWith(`<rect id="trim-guide" x="3" y="3" width="148" height="100"`), '成品线应为 (3,3) 起 148×100');
  assert.ok(tg.includes('stroke-dasharray'));
  // 裁切线起点就在成品线四角（3,3 / 151,3 / 3,103 / 151,103）
  const marks = s.slice(s.indexOf('<g id="crop-marks"'));
  for (const [x, y] of [[3, 3], [151, 3], [3, 103], [151, 103]]) {
    assert.ok(marks.includes(`x1="${x}" y1="${y}"`), `缺角线 ${x},${y}`);
  }
  // 图案铺到出血外沿：底色 rect 是 0 0 printW printH
  assert.ok(s.includes('<rect x="0" y="0" width="154" height="106" fill="#f4ebd9"/>'), '底色没铺满出血');
  // 每版的 SVG 都带 aigc-badge 且在出血内
  for (const ed of ['A', 'B', 'C']) {
    const x = renderPrint({ theme: '巴公房子', editionId: ed, product: 'postcard', palette: 'brick' });
    assert.ok(x.svg.includes('id="aigc-badge"'), ed + ' 版缺角标');
    const badge = x.svg.slice(x.svg.indexOf('id="aigc-badge"'));
    assert.ok(badge.includes('AI 生成'));
    // 预览稿不带成品线（guides 默认 false）
    assert.ok(!x.svg.includes('trim-guide'));
  }
});

/* ===================== 验收 3：素材来源表完整（20） ===================== */
test('A3-1 来源表：每行有出处与许可，三版都有来源，许可全在白名单', () => {
  for (const th of THEMES) {
    const rows = sourceRows(th);
    const au = auditSources(rows);
    assert.equal(au.ok, true, au.errs.join('；'));
    assert.ok(rows.length >= 5);
    for (const r of rows) {
      assert.ok(r.id && r.name && r.from && r.license && r.what, '字段不全 ' + r.id);
      assert.ok(ALLOWED_LICENSES.includes(r.license), '许可不在白名单 ' + r.license);
      assert.ok(['A', 'B', 'C'].includes(r.usedBy[0]) || r.usedBy.length === 3, '三版都要有来源');
      assert.ok(!/https?:\/\//.test(JSON.stringify(r)), '来源表里不许出现外链');
    }
    // 形制说明在来源里，且写明尊重原貌 / 非测绘
    const formRow = rows.find((r) => r.name === '建筑形制参考');
    assert.ok(formRow);
    assert.match(formRow.note, /示意性重绘，非测绘图纸/);
    if (th.kind !== 'custom') assert.match(formRow.note, /未改变/);
    // AI 生成那一行必须标 AI 生成
    const aiRow = rows.find((r) => r.name === '图案生成');
    assert.equal(aiRow.license, 'AI 生成');
  assert.equal(auditSources(rows).ok, true, '来源表体检');
  }
  const c = resolveTheme('自定主题');
  const cr = sourceRows(c);
  assert.equal(auditSources(cr).ok, true);
  assert.match(cr.find((r) => r.name === '建筑形制参考').note, /不对应任何具体建筑/);
  // 体检能抓坏行
  const bad = [...sourceRows(THEMES[0]), { id: 's99', name: 'x', from: '', license: '自绘', usedBy: ['A'] }];
  assert.equal(auditSources(bad).ok, false);
  const bad2 = sourceRows(THEMES[0]).map((r) => r.name === '配色' ? { ...r, from: 'https://example.com/pic' } : r);
  assert.equal(auditSources(bad2).ok, false);
  // 登记校验
  assert.equal(checkSource({ name: '', from: '自拍', license: '自绘' }).status, 400);
  assert.equal(checkSource({ name: '我拍的檐口', from: '', license: '自绘' }).status, 400);
  assert.equal(checkSource({ name: '我拍的檐口', from: '自拍', license: '网图' }).status, 400);
  assert.equal(checkSource({ name: '我拍的檐口', from: 'https://example.com/a.jpg', license: '自绘' }).status, 400);
  assert.equal(checkSource({ name: 'x'.repeat(31), from: '自拍', license: '自绘' }).status, 400);
  const ok = checkSource({ name: '我拍的檐口', from: '本人 2026 年 12 月拍摄', what: '砖砌檐口', license: '自有' });
  assert.equal(ok.ok, true);
  assert.equal(ok.row.license, '自有');
});

test('A3-2 来源表随主题与登记变化，页面可见（接口契约）', async () => {
  await reset();
  const s0 = await state();
  assert.equal(s0.sources.length, 5);
  assert.equal(s0.sourcesAudit.ok, true);
  assert.ok(s0.sources.every((r) => r.from && r.license));
  // 换主题 → 形制说明跟着变
  await API('POST', '/api/theme', { name: '江汉关' });
  const s1 = await state();
  assert.equal(s1.themeInfo.name, '江汉关');
  assert.match(s1.sources.find((r) => r.name === '建筑形制参考').note, /钟楼/);
  assert.match(s1.themeInfo.form, /钟楼/);
  // 登记一条自有素材
  const r = await API('POST', '/api/source', { name: '我拍的檐口', from: '本人 2026 年 12 月拍摄', what: '砖砌檐口', license: '自有' });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.row.id, 's51');
  assert.equal(r.json.row.license, '自有');
  assert.ok(r.json.state.sources.some((x) => x.id === 's51' && x.name === '我拍的檐口'));
  // 登记一条空出处 / 外链 → 400，表不变
  assert.equal((await API('POST', '/api/source', { name: '网图', from: '', license: '自有' })).status, 400);
  assert.equal((await API('POST', '/api/source', { name: '网图', from: 'http://example.com/x.jpg', license: '公有领域' })).status, 400);
  assert.equal((await state()).sources.length, 6);
  // 刷新（重新取 state）还在
  assert.equal((await state()).sources.filter((x) => x.id === 's51').length, 1);
});

/* ===================== 验收 4：说明完整（20） ===================== */
test('A4-1 README 四项齐全 + 文档 + package.json 契约', () => {
  const rd = read('README.md');
  for (const k of ['模型', '许可证', '自测结果', '硬件环境']) assert.ok(rd.includes(k), 'README 缺：' + k);
  for (const k of ['MIT', 'Node.js ≥ 18', 'node server.mjs', '127.0.0.1:8787', 'AI 生成', '出血', '300dpi', '素材来源表', '巴公房子', '黎黄陂路', '明信片', '帆布袋', '冰箱贴']) assert.ok(rd.includes(k), 'README 缺：' + k);
  const doc = read('docs/图案与印刷规格.md');
  for (const k of ['毫米', '像素', '出血', '成品', '300', 'AI 生成', '形制', '许可', '来源表', '接口']) assert.ok(doc.includes(k), 'docs 缺：' + k);
  const pkg = JSON.parse(read('code/package.json'));
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.name, 'saig-22-oldstreet-print');
  assert.ok(pkg.engines.node.includes('18'));
  assert.equal(pkg.dependencies, undefined);
  assert.ok(pkg.scripts.start && pkg.scripts.test);
});

/* ===================== 红线 ===================== */
test('B1 红线①：只用自绘 / 公有领域素材（表内白名单 + 无外链 + 无外部位图）', () => {
  const rows = sourceRows(THEMES[0]);
  assert.ok(rows.every((r) => ['自绘', '自有', '公有领域', 'AI 生成'].includes(r.license)));
  const src = read('code/lib/studio.mjs');
  assert.ok(!/<img\b/.test(src), '出图代码不应引 img 标签');
  assert.ok(!/https?:\/\/[a-z]/i.test(src.replace(/www\.w3\.org/g, '')), '出图代码里不许有外网地址');
  // 页面与服务器不出现 markyin / sk-
  const html = read('code/public/index.html');
  assert.ok(!/markyin\.com/.test(html));
  assert.ok(!/sk-[A-Za-z0-9_-]{16,}/.test(html));
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), '页面里不许有外链');
  assert.ok(!/<img\b|<image\b/.test(html), '页面不引任何图片');
  assert.ok(!/@font-face|fonts\.googleapis/.test(html), '不引外部字体');
  // 只有自定/公有领域/自绘三类入库
  assert.equal(checkSource({ name: '图', from: '某图库', license: '商用' }).status, 400);
});

test('B2 红线②：AI 生成内容加标识（图上角标 + 页面说明 + 元数据三处）', () => {
  for (const th of THEMES) for (const ed of EDITIONS) {
    const r = renderPrint({ theme: th, editionId: ed.id, product: 'postcard', palette: 'brick', dpi: 300 });
    const s = r.svg;
    // ① 图上角标
    assert.ok(s.includes('<g id="aigc-badge">') && s.includes('>AI 生成</text>'), th.id + ed.id + ' 图上缺「AI 生成」角标');
    // ③ 元数据 6 字段
    const metaTxt = s.slice(s.indexOf('>', s.indexOf('<metadata id="aigc-meta"')) + 1, s.indexOf('</metadata>')).replace(/&lt;/g, '<').replace(/&amp;/g, '&');
    const m = JSON.parse(metaTxt);
    for (const k of AIGC_META_FIELDS) assert.ok(k in m, '元数据缺字段 ' + k);
    assert.equal(m.aigc, true);
    assert.equal(m.label, 'AI 生成');
    assert.ok(m.generatedBy && m.source && m.license && m.generatedAt);
    assert.equal(m.dpi, 300);
    assert.deepEqual(m.printMm, [r.spec.printW, r.spec.printH]);
    assert.deepEqual(m.trimMm, [r.spec.wMm, r.spec.hMm]);
    // 元数据写在 <title> 与正文之外，仍属于成品的一部分
    assert.ok(s.includes(`<title>`) && s.includes('AI 生成'));
  }
  // ② 页面说明
  const html = read('code/public/index.html');
  assert.ok(html.includes('AI 生成'), '页面没有说明');
  assert.ok(html.includes('图上角标'), '页面缺「图上角标」说明');
  assert.ok(html.includes('aigc:true'), '页面缺元数据说明');
  assert.ok(html.includes('badge">AI 生成') || html.includes('>AI 生成<'), '页面三版卡片应显示角标说明');
  for (const c of ['最正宗', '第一', '包治']) assert.ok(!html.includes(c), '页面出现不当用词');
});

test('B3 红线③：历史建筑表现要尊重原貌（形制说明 + 不改层数开间 + 通用主题不冒名）', () => {
  // 三个内置主题各带形制说明，写明「未改变」与「非测绘」
  for (const th of THEMES) {
    const r = resolveTheme(th.name);
    assert.equal(r.custom, false);
    assert.match(r.form, /形制说明/);
    assert.match(r.form, /示意性重绘，非测绘图纸/);
    assert.match(r.form, /未改变/);
    assert.ok(r.form.includes('层数') || th.id === 'jianghanguan');
  }
  assert.match(resolveTheme('巴公房子').form, /三层/);
  assert.match(resolveTheme('黎黄陂路').form, /三层/);
  assert.match(resolveTheme('江汉关').form, /钟楼/);
  // 自定主题绝不冒充具体建筑
  const c = resolveTheme('某某大楼');
  assert.equal(c.custom, true);
  assert.match(c.form, /不对应任何具体建筑/);
  assert.equal(c.kind, 'custom');
  // 代码里没有对建筑做「变形」的修辞 / 参数（不出现戏说类词）
  const src = read('code/lib/studio.mjs') + read('code/server.mjs');
  assert.ok(!/distort|戏说|魔改|变形放大/.test(src));
  // 三个内置主题的立面几何参数写死（层数 / 开间），不被请求改
  assert.deepEqual(THEMES.map((t) => t.facade.type), ['street', 'corner', 'tower']);
  assert.equal(THEMES[0].facade.floors, 3);
  assert.equal(THEMES[1].facade.floors, 3);
  // 页面页脚写明形制态度
  const html = read('code/public/index.html');
  assert.ok(html.includes('示意性重绘，非测绘图纸'));
  assert.ok(html.includes('不做变形'));
});

test('B4 接口与会话流：出主题 / 换产品 / 换配色 / 选版 / 批注 / 定稿退回 / 改版标记过期', async () => {
  await reset();
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.title, '22 文创图案');
  assert.equal(h.json.mode, 'template');
  // 初始
  let st = await state();
  assert.equal(st.active.theme.id, 'bagong');
  assert.equal(st.rev, 1);
  assert.equal(st.stage.A.svg.includes('id="crop-marks"'), false);
  assert.equal(st.stage.B.svg.includes('pattern-field'), true);
  // 换主题：黎黄陂路
  let r = await API('POST', '/api/theme', { name: '黎黄陂路' });
  assert.equal(r.status, 200); assert.equal(r.json.theme, '黎黄陂路');
  st = r.json.state;
  assert.equal(st.rev, 2); assert.equal(st.active.theme.id, 'lihuangpi');
  assert.ok(st.notes.every((n) => n.stale === true), '改版后旧批注都要标过期');
  // 自定主题
  r = await API('POST', '/api/theme', { name: '老汉口码头' });
  st = r.json.state;
  assert.equal(st.themeInfo.custom, true);
  assert.match(st.themeInfo.form, /不对应任何具体建筑/);
  assert.equal(st.rev, 3);
  // 空主题 / 超长 / 尖括号 / 非法类型
  for (const b of [{ name: '' }, { name: '   ' }, { name: 'x'.repeat(13) }, { name: '<b>江汉关</b>' }, { name: 123 }, {}]) {
    const rr = await API('POST', '/api/theme', b);
    assert.equal(rr.status, 400, JSON.stringify(b));
  }
  // 同主题重复提交 → unchanged，不加版
  r = await API('POST', '/api/theme', { name: '老汉口码头' });
  assert.equal(r.status, 200); assert.equal(r.json.unchanged, true); assert.equal(r.json.state.rev, 3);
  // 换产品
  r = await API('POST', '/api/product', { id: 'tote' });
  st = r.json.state; assert.equal(st.active.product, 'tote'); assert.equal(st.rev, 4);
  assert.equal(st.stage.A.spec.printW, 346);
  r = await API('POST', '/api/product', { id: 'magnet' });
  st = r.json.state; assert.equal(st.stage.C.spec.wPx, 780); assert.equal(st.rev, 5);
  // 换配色
  r = await API('POST', '/api/palette', { id: 'seal' });
  st = r.json.state; assert.equal(st.active.palette, 'seal'); assert.equal(st.rev, 6);
  assert.ok(st.stage.A.svg.includes('#b23a2e'));
  assert.equal((await API('POST', '/api/palette', { id: 'pink' })).status, 400);
  // 选版不加版
  r = await API('POST', '/api/edition', { id: 'B' });
  assert.equal(r.status, 200); assert.equal(r.json.edition, 'B');
  st = await state(); assert.equal(st.active.edition, 'B'); assert.equal(st.rev, 6);
  assert.equal((await API('POST', '/api/edition', { id: 'Q' })).status, 400);
  // 批注
  r = await API('POST', '/api/note', { edition: 'B', text: '拱窗再大一点' });
  assert.equal(r.status, 200); assert.equal(r.json.note.id, 'n004'); assert.equal(r.json.note.rev, 6);
  st = r.json.state;
  assert.equal(st.notes[0].text, '拱窗再大一点'); assert.equal(st.notes[0].stale, false);
  assert.equal(st.notes.filter((n) => n.stale).length, 3, '前 3 条第 1 版的都该标过期');
  assert.equal((await API('POST', '/api/note', { text: '' })).status, 400);
  assert.equal((await API('POST', '/api/note', { text: 'x'.repeat(121) })).status, 400);
  assert.equal((await API('POST', '/api/note', { text: '好', edition: 'Z' })).status, 400);
  // 退回必须写原因
  assert.equal((await API('POST', '/api/decision', { choice: 'revise', text: '' })).status, 400);
  assert.equal((await API('POST', '/api/decision', { choice: 'maybe' })).status, 400);
  st = await state(); assert.equal(st.rev, 6);
  r = await API('POST', '/api/decision', { choice: 'revise', text: '砖纹太密' });
  st = r.json.state;
  assert.equal(st.rev, 7); assert.equal(st.decision.choice, 'revise'); assert.equal(st.decision.text, '砖纹太密');
  assert.equal(st.decisionStale, false);
  assert.equal(st.notes.find((n) => n.id === 'n004').stale, true, '退回改后上一版批注也过期');
  // 定稿
  r = await API('POST', '/api/decision', { choice: 'approve' });
  st = r.json.state; assert.equal(st.decision.choice, 'approve'); assert.equal(st.decision.rev, 7);
  // 定稿后再改版 → decisionStale
  r = await API('POST', '/api/edition', { id: 'C' });
  assert.equal(r.status, 200);
  r = await API('POST', '/api/theme', { name: '江汉关' });
  st = r.json.state;
  assert.equal(st.rev, 8); assert.equal(st.decisionStale, true);
  // 持久化：文件里有 seed 标记，重启后仍在（用 /api/reset 复位验证）
  r = await API('POST', '/api/reset');
  st = r.json.state;
  assert.equal(st.rev, 1); assert.equal(st.active.theme.id, 'bagong'); assert.equal(st.exports.length, 0); assert.equal(st.decision, null);
});

test('B5 导出记录与并发：三条导出入账、并发写不互相踩', async () => {
  await reset();
  // 并发 3 条导出
  const rs = await Promise.all([
    API('POST', '/api/export', { edition: 'A', product: 'postcard', format: 'svg', bytes: 1000 }),
    API('POST', '/api/export', { edition: 'B', product: 'tote', format: 'png', bytes: 2000 }),
    API('POST', '/api/export', { edition: 'C', product: 'magnet', format: 'svg', marks: true, bytes: 3000 }),
  ]);
  assert.ok(rs.every((x) => x.status === 200), '并发导出应全成功');
  const st = await state();
  assert.equal(st.exports.length, 3);
  assert.deepEqual(st.exports.map((x) => x.id).sort(), ['e001', 'e002', 'e003']);
  const e3 = st.exports.find((x) => x.id === 'e003');
  assert.equal(e3.mode, 'print'); assert.equal(e3.product, 'magnet'); assert.equal(e3.pxW, 780); assert.equal(e3.aigc, 'AI 生成');
  const e2 = st.exports.find((x) => x.id === 'e002');
  assert.equal(e2.mode, 'preview'); assert.equal(e2.format, 'png'); assert.equal(e2.pxH, 4795);
  // 并发：同时换主题 + 加批注 + 换配色（串行化，不丢更新）
  const c = await Promise.all([
    API('POST', '/api/theme', { name: '黎黄陂路' }),
    API('POST', '/api/note', { edition: 'A', text: '路灯位置再靠里' }),
    API('POST', '/api/palette', { id: 'night' }),
  ]);
  assert.ok(c.every((x) => x.status === 200), '并发写应全成功');
  const s2 = await state();
  assert.equal(s2.active.theme.id, 'lihuangpi');
  assert.equal(s2.active.palette, 'night');
  assert.ok(s2.notes.some((n) => n.text === '路灯位置再靠里'));
  assert.ok(s2.rev >= 3);
  // 错方法 / 未知接口 / 坏 JSON / 接口参数缺失
  assert.equal((await API('GET', '/api/theme')).status, 404);
  assert.equal((await API('DELETE', '/api/state')).status, 404);
  assert.equal((await API('POST', '/api/nope', {})).status, 404);
  assert.equal((await API('POST', '/api/theme', undefined, '{bad json')).status, 400);
  assert.equal((await API('POST', '/api/note', {})).status, 400);
  assert.equal((await API('POST', '/api/decision', {})).status, 400);
  // 页面前端契约 id 都在
  const html = read('code/public/index.html');
  for (const id of ['stage', 'statusline', 'btnMain', 'themeInput', 'btnTheme', 'themes', 'zoom', 'chkGuide', 'specTxt', 'btnSvgPrev', 'btnSvgPrint', 'btnPng', 'prodTabs', 'specTable', 'palRow', 'decisionBox', 'notes', 'noteInput', 'btnNote', 'sources', 'srcHint', 'fName', 'fFrom', 'fWhat', 'fLic', 'btnSrc', 'exports', 'log', 'toast', 'modeTxt']) {
    assert.ok(html.includes(`id="${id}"`), '页面缺 id：' + id);
  }
  assert.ok(html.includes('@media (max-width:640px)'));
  assert.ok(html.includes('viewport'));
  assert.ok(html.includes('出 3 套'));
  assert.ok(html.includes('成品线'));
  assert.ok(html.includes('模板模式'));
});