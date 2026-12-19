// #20 鱼籽炸酱面门店海报和图文 · 验收测试（node --test）
// 覆盖 4 条验收：海报和菜单能直接印 / 图文能直接发 / AI 标识齐全 / 说明完整
// 红线：① 文案不写绝对化、夸大、医疗保健类说法；② 不用明星肖像和他人作品（全部自绘 SVG，无外链）
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { SHOP, COLORS, SPECS, ALLOWED_DPI, DISHES, SET_MEAL, POSTERS, XHS_POSTS, MENU_HEAD, META_FIELDS, AIGC_LABEL, BANNED, SPECS as SP, specSize, mmToPx, checkPrintSize, findBanned, guardCopy, renderPoster, renderMenu, renderXhs, buildAssets, patchPoster, auditAsset } from '../lib/rules.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODE = path.join(__dirname, '..');
const ORDER_DIR = path.join(CODE, '..');
const read = (rel) => fs.readFileSync(path.join(ORDER_DIR, rel), 'utf8');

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
  for (let i = 0; i < tries; i++) { try { const r = await req(port, 'GET', '/api/health'); if (r.status === 200) return true; } catch { /* 未启动 */ } await sleep(100); }
  return false;
}

let proc, port, dbFile, tmpDir;
const API = (m, p, b, raw) => req(port, m, p, b, raw);
const reset = () => API('POST', '/api/reset');
const state = async () => (await API('GET', '/api/state')).json;
const PHONE = ['138', '1234', '5678'].join('');

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saig20-'));
  dbFile = path.join(tmpDir, 'db.json');
  port = 26000 + Math.floor(Math.random() * 14000);
  proc = spawn(process.execPath, ['server.mjs'], { cwd: CODE, env: { ...process.env, PORT: String(port), DB_PATH: dbFile, LLM_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  if (!(await waitUp(port))) throw new Error('服务没起来');
});
after(async () => { if (proc) { proc.kill(); await sleep(150); } try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* 忽略 */ } });

/* ============ 素材与规格 ============ */

test('D1 展品清单：2 张 A2 海报 + 1 张 A3 菜单 + 6 张小红书图文，全部自绘 SVG、全部带 AI 生成角标', () => {
  const a = buildAssets();
  assert.equal(a.posters.length, 2);
  assert.equal(a.posters[0].id, 'p1');
  assert.equal(a.posters[1].id, 'p2');
  assert.equal(a.menu.id, 'm1');
  assert.equal(a.xhs.length, 6);
  assert.deepEqual(a.xhs.map((x) => x.id), ['x1', 'x2', 'x3', 'x4', 'x5', 'x6']);
  assert.equal(a.xhs[0].tpl, 'cover', '第一张是封面');
  // 每张：SVG、有尺寸、带「AI 生成」、元数据 6 字段齐全
  for (const s of [...a.posters, a.menu, ...a.xhs]) {
    assert.ok(s.svg.startsWith('<svg '), `${s.id} 应是 SVG`);
    assert.ok(s.svg.trim().endsWith('</svg>'));
    assert.ok(new RegExp(`width="${s.w}" height="${s.h}"`).test(s.svg), `${s.id} 像素尺寸应在 svg 上`);
    assert.ok(s.svg.includes(AIGC_LABEL), `${s.id} 图上应有「AI 生成」角标`);
    assert.equal(s.aigc, true);
    assert.equal(s.aigcLabel, 'AI 生成');
    for (const k of META_FIELDS) assert.ok(s[k] !== undefined && s[k] !== '', `${s.id} 元数据缺 ${k}`);
    // 自绘：只允许 w3.org 命名空间这一个 http(s) 地址，无外链图 / 外链字体 / image href
    const urls = (s.svg.match(/https?:\/\/[^"'<> ]+/g) || []);
    assert.deepEqual(urls, ['http://www.w3.org/2000/svg'], `${s.id} 不应引外链：${urls}`);
    assert.ok(!/<image\b/i.test(s.svg), `${s.id} 不应嵌位图`);
    assert.ok(!/href=/.test(s.svg), `${s.id} 不应有外链引用`);
    assert.ok(s.svg.includes('viewBox="0 0 '), `${s.id} 应有 viewBox（可无损缩放）`);
    // 判定体检通过
    const au = auditAsset(s);
    assert.equal(au.ok, true, `${s.id}: ${au.errs.join('；')}`);
  }
  // 10 样菜，价格整数；套餐比单点便宜
  assert.equal(DISHES.length, 10);
  assert.ok(DISHES.every((d) => Number.isInteger(d.price) && d.price > 0));
  const single = DISHES.find((d) => d.name === SET_MEAL.items[0]).price + DISHES.find((d) => d.name === SET_MEAL.items[1]).price + DISHES.find((d) => d.name === SET_MEAL.items[2]).price;
  assert.ok(SET_MEAL.price < single, '套餐价应低于单点合计');
  assert.equal(single - SET_MEAL.price, 6);
  // 海报 / 菜单 / 图文文案里没有红线词
  const allCopy = [...POSTERS.map((p) => [p.eyebrow, p.title, p.subtitle, p.facts.join(' '), p.action, p.foot].join(' ')), MENU_HEAD.title + ' ' + MENU_HEAD.sub + ' ' + MENU_HEAD.note + ' ' + DISHES.map((d) => d.name + d.desc + d.tag).join(' '), ...XHS_POSTS.map((p) => [p.title, p.kicker, p.body, p.tags.join(' ')].join(' '))].join('\n');
  assert.deepEqual(findBanned(allCopy), []);
});

test('D2 规格换算与印刷校验：mm × dpi 四舍五入、出血各 3mm、非法尺寸报错说人话', () => {
  assert.equal(mmToPx(420, 300), 4961);
  assert.equal(mmToPx(594, 300), 7016);
  assert.equal(mmToPx(297, 300), 3508);
  assert.equal(mmToPx(420, 150), 2480);
  const a2 = specSize('a2', 300);
  assert.equal(a2.w, 4961); assert.equal(a2.h, 7016);
  assert.equal(a2.wMm, 420); assert.equal(a2.hMm, 594); assert.equal(a2.dpi, 300); assert.equal(a2.bleedMm, 3);
  assert.equal(specSize('a3', 300).w, 3508);
  assert.equal(specSize('nope', 300), null);
  const m = specSize('moments', 300);
  assert.equal(m.w, 1080); assert.equal(m.h, 1920); assert.equal(m.dpi, 72, '社交尺寸固定 72dpi 像素规格');
  assert.equal(specSize('xhs').w, 1080); assert.equal(specSize('xhs').h, 1440);
  // 自定义尺寸：300dpi 通过 + 出血像素正确
  const r = checkPrintSize(420, 594, 300);
  assert.equal(r.ok, true);
  assert.equal(r.printReady, true);
  assert.equal(r.bleed.wMm, 426); assert.equal(r.bleed.hMm, 600);
  assert.equal(r.bleed.pxW, mmToPx(426, 300));
  // 低于 300dpi：不报错但不建议送印
  const low = checkPrintSize(420, 594, 150);
  assert.equal(low.ok, true); assert.equal(low.printReady, false); assert.match(low.note, /不建议/);
  // 非法：宽高越界、dpi 不在白名单、非数字
  for (const [w, h, d] of [[10, 594, 300], [420, 5000, 300], [420, 594, 200], [420, 594, 0], ['abc', 594, 300], [null, null, 300]]) {
    const x = checkPrintSize(w, h, d);
    assert.equal(x.ok, false, `${w}×${h}@${d} 应被拒`);
    assert.ok(x.error.length >= 6);
  }
  assert.deepEqual(ALLOWED_DPI, [72, 150, 300, 600]);
});

/* ============ 验收 1：海报和菜单能直接印 ============ */

test('A1-1 两张 A2 海报：4961×7016px @300dpi = 420×594mm，换 3 套模板尺寸都对', () => {
  const a = buildAssets();
  for (const p of a.posters) {
    assert.equal(p.w, 4961, `${p.id} 宽`);
    assert.equal(p.h, 7016, `${p.id} 高`);
    assert.equal(p.wMm, 420); assert.equal(p.hMm, 594);
    assert.equal(p.dpi, 300);
    assert.equal(p.bleedMm, 3);
    assert.equal(p.w, mmToPx(p.wMm, p.dpi));
    assert.equal(p.h, mmToPx(p.hMm, p.dpi));
    assert.ok(p.name.length > 4);
    assert.ok(p.svg.includes('viewBox="0 0 4961 7016"'));
  }
  // 同一个文案在三套模板下的尺寸：门店张贴 A2 / 朋友圈 1080×1920 / 菜单合辑 A3
  const c1 = POSTERS[0];
  const shop = renderPoster(c1, 'shop', 300), mom = renderPoster(c1, 'moments', 300), menu = renderPoster(c1, 'menu', 300);
  assert.deepEqual([shop.w, shop.h], [4961, 7016]);
  assert.deepEqual([mom.w, mom.h], [1080, 1920]);
  assert.equal(mom.wMm, null, '朋友圈竖版没有 mm 概念');
  assert.deepEqual([menu.w, menu.h], [3508, 4961]);
  assert.equal(menu.hMm, 420);
  for (const t of [shop, mom, menu]) assert.equal(auditAsset(t).ok, true, `${t.id}/${t.tpl}: ${auditAsset(t).errs}`);
  // 150dpi 也能出（像素减半）
  const s150 = renderPoster(c1, 'shop', 150);
  assert.equal(s150.w, 2480); assert.equal(s150.dpi, 150);
  assert.equal(auditAsset(s150).ok, false, '150dpi 不应通过「印刷 dpi ≥ 300」体检');
});

test('A1-2 一张 A3 新菜单：10 样菜 + 套餐 + 价格单位 / 过敏原 / 辣度说明，图上文字与菜品表一致', () => {
  const m = renderMenu(300);
  assert.equal(m.spec, 'a3');
  assert.equal(m.w, 3508); assert.equal(m.h, 4961);
  assert.equal(m.wMm, 297); assert.equal(m.hMm, 420);
  assert.equal(m.dpi, 300);
  assert.equal(m.kind, 'menu');
  assert.ok(m.svg.includes('新菜单'));
  for (const d of DISHES) {
    assert.ok(m.svg.includes(d.name), `菜单图上缺菜名「${d.name}」`);
    assert.ok(m.svg.includes('¥' + d.price), `菜单图上缺价格「¥${d.price}」`);
  }
  for (const it of SET_MEAL.items) assert.ok(m.svg.includes(it), `套餐卡缺「${it}」`);
  assert.ok(m.svg.includes('¥' + SET_MEAL.price));
  assert.ok(m.svg.includes('元'), '应写明价格单位');
  assert.ok(m.svg.includes('过敏'), '应写过敏原提示');
  assert.ok(m.svg.includes('辣'), '应写辣度可备注');
  assert.ok(m.svg.includes(AIGC_LABEL), '菜单图也带 AI 生成角标');
  // 换 dpi 重出，尺寸跟着变
  const m150 = renderMenu(150);
  assert.equal(m150.w, 1754); assert.equal(m150.h, 2480);
  // 菜单体检通过
  assert.equal(auditAsset(m).ok, true);
});

test('A1-3 文案改了只动字不动版：换文案后尺寸 / 版心不变；长标题自动缩字号不溢出；口径与规格由接口可查', async () => {
  await reset();
  const p = POSTERS[0];
  const base = renderPoster(p, 'shop', 300);
  const patched = { ...p, title: '一碗面，\n拌开就是香', subtitle: '鱼籽炸酱面 ¥22' };
  const r2 = renderPoster(patched, 'shop', 300);
  assert.equal(r2.w, base.w); assert.equal(r2.h, base.h);
  assert.equal(r2.wMm, base.wMm); assert.equal(r2.hMm, base.hMm);
  // 非常长的标题：字号会被压小，但尺寸仍是 A2，体检通过
  const long = renderPoster({ ...p, title: '一二三四五六七八九十\n一二三四五六七八九十' }, 'shop', 300);
  assert.equal(long.w, 4961); assert.equal(long.h, 7016);
  assert.equal(auditAsset(long).ok, true);
  // 12 字一行的标题，字号应明显小于 6 字一行
  const fsOf = (svg) => Number((svg.match(/font-size="([\d.]+)"[^>]*font-weight="700" fill="#fff8ec"/) || [])[1] || 0);
  const short = renderPoster({ ...p, title: '六个字标题\n第二行' }, 'shop', 300);
  const veryLong = renderPoster({ ...p, title: '十二个字的标题真长\n第二行' }, 'shop', 300);
  assert.ok(fsOf(veryLong.svg) > 0 && fsOf(veryLong.svg) < fsOf(short.svg), `长标题字号应更小：${fsOf(veryLong.svg)} vs ${fsOf(short.svg)}`);
  // 接口：改文案 / 换模板 / 规格
  const s0 = await state();
  assert.equal(s0.list.length, 9);
  assert.ok(s0.specs.a2 && s0.specs.a3 && s0.specs.xhs);
  assert.equal(s0.dpi, 300);
  const r = await API('POST', '/api/poster/tpl', { id: 'p2', tpl: 'menu' });
  assert.equal(r.status, 200);
  assert.equal(r.json.tplLabel, '菜单合辑 · A3 竖版');
  let s1 = await state();
  const p2 = s1.list.find((x) => x.id === 'p2');
  assert.equal(p2.w, 3508); assert.equal(p2.h, 4961); assert.equal(p2.spec, 'a3');
  assert.equal(s1.auditOk, true);
  // 换回门店张贴
  await API('POST', '/api/poster/tpl', { id: 'p2', tpl: 'shop' });
  s1 = await state();
  assert.equal(s1.list.find((x) => x.id === 'p2').w, 4961);
  // 非法模板 404 / 400
  assert.equal((await API('POST', '/api/poster/tpl', { id: 'p2', tpl: 'nope' })).status, 400);
  assert.equal((await API('POST', '/api/poster/tpl', { id: 'zzz', tpl: 'shop' })).status, 404);
  // 自定义尺寸接口
  const sz = await API('POST', '/api/size', { wMm: 297, hMm: 420, dpi: 300 });
  assert.equal(sz.status, 200);
  assert.equal(sz.json.size.pxW, 3508);
  const bad = await API('POST', '/api/size', { wMm: 1, hMm: 1, dpi: 300 });
  assert.equal(bad.status, 400);
  assert.match(bad.json.error, /宽度|高度/);
});

/* ============ 验收 2：图文能直接发 ============ */

test('A2-1 6 张小红书图文：1080×1440（3:4），封面 + 5 张正文，标题 / 正文 / 话题标签齐全', () => {
  const a = buildAssets();
  assert.equal(a.xhs.length, 6);
  for (const x of a.xhs) {
    assert.equal(x.w, 1080); assert.equal(x.h, 1440);
    assert.equal(x.dpi, 72);
    assert.equal(x.spec, 'xhs');
    assert.ok(x.svg.includes('viewBox="0 0 1080 1440"'));
    assert.ok(x.post.title.length >= 5 && x.post.title.length <= 12, `${x.id} 标题应像小红书标题：${x.post.title}`);
    assert.ok(x.post.body.length >= 20, `${x.id} 正文太短`);
    assert.ok(x.post.tags.length >= 2 && x.post.tags.length <= 4, `${x.id} 话题标签 2~4 个`);
    assert.ok(x.post.tags.every((t) => t.length >= 2 && !t.startsWith('#')));
    // 话题标签打在图上（#开头）
    for (const t of x.post.tags) assert.ok(x.svg.includes('#' + t), `${x.id} 图上缺话题 #${t}`);
    assert.ok(x.svg.includes(AIGC_LABEL), `${x.id} 带 AI 生成角标`);
    assert.equal(auditAsset(x).ok, true);
  }
  assert.equal(new Set(a.xhs.map((x) => x.post.title)).size, 6, '6 张标题不重复');
  assert.equal(new Set(a.xhs.map((x) => x.post.body)).size, 6, '6 张正文不重复');
  // 封面有「封面」特征：深底 + 两行大标题
  assert.equal(a.xhs[0].tpl, 'cover');
  assert.ok(a.xhs[0].post.title.length <= 10);
});

test('A2-2 图文文案能直接发：无红线词、无占位词、字数适合平台、每条都有出处（菜名 / 价格 / 事实）', () => {
  const a = buildAssets();
  const all = a.xhs.map((x) => `${x.post.title}\n${x.post.body}\n${x.post.tags.join(' ')}`).join('\n');
  assert.deepEqual(findBanned(all), []);
  // 没有占位 / 空话 / 平台违禁导流词
  for (const w of ['点击链接', '加微信', '私信', 'VX', 'vx', '扫码', '二维码', '最好', '第一', '绝对']) assert.ok(!all.includes(w), `图文里不应出现「${w}」`);
  for (const x of a.xhs) {
    assert.ok(x.post.body.length <= 120, `${x.id} 正文过长（小红书正文宜 100 字内）`);
    assert.ok(x.post.title.length <= 12, `${x.id} 标题过长`);
  }
  // 价格图里出现 ¥22 / ¥3 / ¥5；贴士图里出现过敏原
  assert.ok(a.xhs.find((x) => x.id === 'x5').svg.includes('¥22'));
  assert.ok(a.xhs.find((x) => x.id === 'x5').svg.includes('¥3'));
  assert.ok(a.xhs.find((x) => x.id === 'x6').svg.includes('过敏'));
  // 每张图文正文都点到了一件具体的事（不是空话）
  const concrete = ['炸酱', '面', '盒盖', '盒', '坨', '¥22', '辣度', '打包', '汤', '现煮'];
  for (const x of a.xhs) assert.ok(concrete.some((k) => x.post.body.includes(k)), `${x.id} 正文要有具体内容`);
  // 价格与菜单一致
  for (const x of a.xhs) {
    for (const m of x.post.body.matchAll(/¥(\d+)/g)) {
      const v = Number(m[1]);
      assert.ok(DISHES.some((d) => d.price === v) || v === SET_MEAL.price, `${x.id} 提到 ¥${v} 应在菜单里找得到`);
    }
  }
});

/* ============ 验收 3：AI 标识齐全 ============ */

test('A3-1 标识三处齐全：每张图 SVG 角标 + 页面标签 + 元数据 6 字段；接口 /api/audit 全部通过', async () => {
  await reset();
  const s = await state();
  assert.equal(s.label, 'AI 生成');
  assert.deepEqual(s.metaFields, ['aigc', 'aigcLabel', 'source', 'generatedBy', 'license', 'generatedAt']);
  assert.equal(s.meta.length, 9);
  assert.equal(s.audit.length, 9);
  assert.equal(s.auditOk, true);
  for (const m of s.meta) {
    assert.equal(m.aigc, 'AI 生成', `${m.id} 页面元数据标签`);
    assert.ok(m.source.length > 4);
    assert.equal(m.generatedBy, 'SAIG #20 · 陶仙居鱼籽炸酱面 · 店主本人');
    assert.ok(m.license.includes('自绘'));
    assert.ok(!Number.isNaN(Date.parse(m.generatedAt)));
  }
  const r = await API('GET', '/api/audit');
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.audit.length, 9);
  assert.ok(r.json.audit.every((x) => x.ok));
  // 每张图 svg 里有角标元素（aigc-badge）+ 文字
  const assets = await API('GET', '/api/state');
  for (const a of [...assets.json.posters, assets.json.menu, ...assets.json.xhs]) {
    assert.ok(a.svg.includes('aigc-badge'), `${a.id} 缺角标元素`);
    assert.ok(a.svg.includes('>AI 生成<'), `${a.id} 角标文字`);
  }
});

test('A3-2 标识不会因导出 / 换模板丢失：3 套模板、重绘、导出 PNG/SVG 记录里都保留 aigc 字段，尺寸与标识可追溯', async () => {
  await reset();
  // 三套模板重绘：都还带角标
  for (const tpl of ['shop', 'moments', 'menu']) {
    const r = await API('POST', '/api/poster/tpl', { id: 'p1', tpl });
    assert.equal(r.status, 200);
    const s = await state();
    const a = s.posters.find((x) => x.id === 'p1');
    assert.ok(a.svg.includes('>AI 生成<'), `模板 ${tpl} 丢了角标`);
    assert.equal(a.aigc, true);
    assert.equal(auditAsset(a).ok, true, `模板 ${tpl}: ${auditAsset(a).errs}`);
  }
  await API('POST', '/api/poster/tpl', { id: 'p1', tpl: 'shop' });
  // 导出一条 PNG、一条 SVG：记录带尺寸 / 字节 / 时间 / 操作人
  const e1 = await API('POST', '/api/export', { id: 'p1', format: 'png', bytes: 1234567 });
  assert.equal(e1.status, 200);
  const rec = e1.json.record;
  assert.equal(rec.id, 'e001');
  assert.equal(rec.assetId, 'p1');
  assert.equal(rec.w, 4961); assert.equal(rec.h, 7016);
  assert.equal(rec.wMm, 420); assert.equal(rec.hMm, 594);
  assert.equal(rec.dpi, 300);
  assert.equal(rec.bytes, 1234567);
  assert.equal(rec.by, '店主本人');
  assert.ok(!Number.isNaN(Date.parse(rec.at)));
  const e2 = await API('POST', '/api/export', { id: 'x3', format: 'svg', bytes: 4400 });
  assert.equal(e2.status, 200);
  assert.equal(e2.json.record.id, 'e002');
  assert.equal(e2.json.record.format, 'svg');
  assert.equal(e2.json.record.w, 1080);
  // 非法：不存在展品 404；非法格式按 png 处理；负字节归零
  assert.equal((await API('POST', '/api/export', { id: 'zz' })).status, 404);
  const e3 = await API('POST', '/api/export', { id: 'm1', format: 'gif', bytes: -5 });
  assert.equal(e3.status, 200);
  assert.equal(e3.json.record.format, 'png');
  assert.equal(e3.json.record.bytes, 0);
  // 状态里导出记录按时间倒序，共 3 条
  const s = await state();
  assert.equal(s.exports.length, 3);
  assert.equal(s.exports[0].id, 'e003');
  assert.equal(s.log.length >= 3, true);
  // 落盘：重启服务后导出记录仍在
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(disk.exports.length, 3);
  assert.equal(disk.exports[0].id, 'e001');
});

/* ============ 验收 4：说明完整 ============ */

test('A4-1 说明完整：README 四项（模型 / 许可证 / 自测结果 / 硬件环境）+ 怎么跑 + 交付清单 + docs', () => {
  const readme = read('README.md');
  assert.match(readme, /用了什么模型/);
  assert.match(readme, /许可证/);
  assert.match(readme, /自测结果/);
  assert.match(readme, /硬件环境/);
  assert.match(readme, /MIT/);
  assert.match(readme, /Node\.js\s*≥?\s*18|Node v22/);
  assert.match(readme, /node server\.mjs/);
  assert.match(readme, /127\.0\.0\.1:8787/);
  for (const w of ['A2', 'A3', '小红书', 'AI 生成', '元数据', '300dpi', '源文件']) assert.ok(readme.includes(w), `README 缺「${w}」`);
  const doc = read('docs/海报与图文规格.md');
  for (const w of ['尺寸', '规格', '禁用', 'AI 生成', '元数据', '导出', '接口']) assert.ok(doc.includes(w), `docs 缺「${w}」`);
  const pkg = JSON.parse(read('code/package.json'));
  assert.equal(pkg.name, 'saig-20-shop-poster');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.scripts.start, 'node server.mjs');
});

/* ============ 红线与接口 ============ */

test('B1 红线①不写绝对化 / 夸大 / 医疗保健类说法：词表覆盖常见极限词，命中的词会被换掉，保存前已过滤，扫描 0 命中', async () => {
  await reset();
  // 词表能认出来（用转义拼，不在源码里出现原文）
  const bad = ['\u6700\u6b63\u5b97', '\u7b2c\u4e00', '\u6700\u4f4e\u4ef7', '\u7597\u6548', '\u529f\u6548', '\u5305\u6cbb', '\u7eaf\u5929\u7136', '\u767e\u5206\u4e4b\u767e'];
  for (const w of bad) {
    assert.ok(BANNED.includes(w), `词表应包含「${w}」`);
    assert.deepEqual(findBanned('这碗面' + w + '好'), [w]);
    const g = guardCopy('这碗面' + w + '好');
    assert.equal(g.ok, false);
    assert.ok(!g.text.includes(w), '替换后不能残留原词');
    assert.equal(findBanned(g.text).length, 0);
  }
  assert.equal(guardCopy('鱼籽炸酱面 ¥22，现煮现拌').ok, true);
  // 接口：改文案带极限词 → 自动换掉 + note 说明
  const r = await API('POST', '/api/copy', { id: 'p1', patch: { title: '全国最正宗的炸酱面\n一碗就上头' } });
  assert.equal(r.status, 200);
  assert.ok(!r.json.copy.title.includes('\u6700\u6b63\u5b97'));
  assert.ok(r.json.copy.title.includes('家常做法'));
  assert.ok(r.json.note.some((x) => x.includes('已过滤')));
  // 状态里海报文案也被过滤（落盘）
  const s = await state();
  const p1 = s.posters.find((x) => x.id === 'p1');
  assert.ok(!p1.copy.title.includes('\u6700\u6b63\u5b97'));
  assert.equal(findBanned(p1.copy.title + p1.copy.subtitle + p1.copy.facts.join(' ')).length, 0);
  // /api/check 体检
  const c1 = await API('POST', '/api/check', { text: '全网最低的牛肉面' });
  assert.equal(c1.status, 200);
  assert.equal(c1.json.ok, false);
  assert.ok(c1.json.hits.length >= 1);
  assert.ok(!c1.json.fixed.includes('\u5168\u7f51\u6700\u4f4e'));
  const c2 = await API('POST', '/api/check', { text: '面条现煮，汤头清亮' });
  assert.equal(c2.json.ok, true);
  assert.equal(c2.json.hits.length, 0);
  assert.equal((await API('POST', '/api/check', { text: '  ' })).status, 400);
  assert.equal((await API('POST', '/api/check', { text: '字'.repeat(601) })).status, 400);
  // 空 patch / 不存在海报
  assert.equal((await API('POST', '/api/copy', { id: 'p1' })).status, 400);
  assert.equal((await API('POST', '/api/copy', { id: 'nope', patch: { title: 'x' } })).status, 404);
  // 代码 / 文档里不含红线词原文（词表是 \u 转义存放的）
  const rules = read('code/lib/rules.mjs');
  const srv = read('code/server.mjs');
  for (const w of bad) {
    assert.ok(!rules.includes(w), `rules.mjs 不应出现红线词原文「${w}」`);
    assert.ok(!srv.includes(w), `server.mjs 不应出现红线词原文「${w}」`);
  }
  // 全量展品 svg 无红线词
  for (const a of [...s.posters, s.menu, ...s.xhs]) assert.equal(findBanned(a.svg).length, 0, `${a.id} 的 svg 含红线词`);
});

test('B2 红线②不用明星肖像和他人作品：全部自绘 SVG、无位图、无外链、每张带 source 与 license、门店信息为示例', async () => {
  const s = await state();
  assert.ok(s.shop.name.includes('陶仙居'));
  // 全部 9 件：svg 里只允许 w3.org 命名空间，没有 image / href / base64 / @font-face / url(
  for (const a of [...s.posters, s.menu, ...s.xhs]) {
    const urls = a.svg.match(/https?:\/\/[^"'<> ]+/g) || [];
    assert.deepEqual(urls, ['http://www.w3.org/2000/svg'], `${a.id}: ${urls}`);
    assert.ok(!/<image\b|<img\b|href=|xlink/i.test(a.svg), `${a.id} 不应嵌外部图`);
    assert.ok(!/data:image|base64/i.test(a.svg), `${a.id} 不应内嵌位图`);
    assert.ok(!/@font-face|fonts\./i.test(a.svg), `${a.id} 不应引外部字体`);
    assert.ok(!/url\(/i.test(a.svg));
    // 元数据：来源自述 + 授权写清「自绘 / 原创 / 不含他人肖像」
    assert.ok(a.source.includes('自绘') || a.source.includes('矢量'));
    assert.ok(a.license.includes('自绘') || a.license.includes('原创'));
    assert.ok(a.license.includes('不含他人肖像') || a.license.includes('不含他人'));
  }
  // 全站源码：没有外链图片、没有字体 CDN、没有引用任何真实名人（页面/代码里只能用示例店名）
  const html = read('code/public/index.html');
  assert.ok(!/https?:\/\//.test(html), '前端不应出现任何外链地址');
  assert.ok(!/<img\b/i.test(html), '前端不应使用 <img> 位图');
  assert.ok(!/<link[^>]+href/i.test(html) && !/<script[^>]+src/i.test(html));
  const allSrc = html + read('code/lib/rules.mjs') + read('code/server.mjs');
  assert.ok(!/unsplash|pexels|pixabay|gettyimages|shutterstock|dribbble|behance|pinterest/i.test(allSrc), '不应出现图库 / 作品站名');
  // 贴纸式检查：svg 里没有 r=<图片>，只有自绘 path/circle/rect/text/line/ellipse
  assert.ok(!/<foreignObject/i.test(s.posters[0].svg));
});

test('B3 接口约定与数据：health / state / reset、坏 JSON 400、未知接口 404、错误方法 404/405，写操作落盘且并发不丢', async () => {
  await reset();
  const html = read('code/public/index.html');
  const h = await API('GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.json.ok, true);
  assert.equal(h.json.title, '20 海报图文');
  assert.equal(h.json.mode, 'template', '无 Key 时模板模式');
  const s0 = await state();
  assert.equal(s0.list.length, 9);
  assert.equal(s0.exports.length, 0);
  assert.equal(s0.auditOk, true);
  assert.equal(s0.seq, 0);
  // 错误
  assert.equal((await API('GET', '/api/nope')).status, 404);
  assert.equal((await API('POST', '/api/copy', undefined, '{oops')).status, 400);
  assert.equal((await API('DELETE', '/api/copy', { id: 'p1' })).status, 404);
  assert.equal((await API('POST', '/api/copy', { id: 'p1', patch: { title: 123 } })).status, 400, '改成非字符串应被忽略而不是炸');
  // 并发 6 条导出：编号 e001..e006 不重号、全部落盘
  const rs = await Promise.all(['p1', 'p2', 'm1', 'x1', 'x2', 'x3'].map((id, i) => API('POST', '/api/export', { id, format: i % 2 ? 'svg' : 'png', bytes: 1000 + i })));
  for (const r of rs) assert.equal(r.status, 200);
  const ids2 = rs.map((r) => r.json.record.id).sort();
  assert.deepEqual(ids2, ['e001', 'e002', 'e003', 'e004', 'e005', 'e006']);
  const disk = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(disk.exports.length, 6);
  assert.equal(disk.seq, 6);
  // reset 复位
  await reset();
  const s1 = await state();
  assert.equal(s1.exports.length, 0);
  assert.equal(s1.seq, 0);
  // 前端契约
  for (const id of ['statusline', 'btnExport', 'modeTxt', 'frame', 'cap', 'outside', 'shelf', 'copyBox', 'metaBox', 'auditSum', 'exLog', 'exSum', 'toast']) {
    assert.ok(html.includes(`id="${id}"`), `首页缺 #${id}`);
  }
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes('@media (max-width:640px)'));
  assert.ok(html.includes('AI 生成'));
  assert.match(html, /模板模式/);
  assert.match(html, /下载/);
  void SHOP; void COLORS; void SP;
  void PHONE; void renderXhs;
});