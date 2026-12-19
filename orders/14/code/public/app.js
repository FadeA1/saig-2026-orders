/* #14 互评与信用规则 —— 前端逻辑（public/app.js，与后端分离；只走 /api/*） */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PCT = (n) => (Math.round(Number(n || 0) * 1000) / 10) + '%';
let S = null, sel = null, sortK = 'score', sortDir = -1, q = '';
let _busy = false, _tt = null;
async function api(method, url, body) {
  const res = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || ('请求失败 ' + res.status));
  return d;
}
function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(_tt); _tt = setTimeout(() => { t.className = 'toast'; }, 2800); }
async function act(fn) { if (_busy) return; _busy = true; try { await fn(); } catch (e) { toast(e.message || String(e), true); } finally { _busy = false; } }

/* ---------- 主题：light → dark → auto 三态循环，localStorage 记忆 ---------- */
const THEME_KEY = 'saig14-theme';
const THEME_LABEL = { light: '浅色', dark: '深色', auto: '跟随系统' };
function themeMode() { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch { return 'auto'; } }
function applyTheme(mode) {
  const dark = mode === 'dark' || (mode === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const b = $('#btnTheme');
  if (b) b.textContent = '主题：' + THEME_LABEL[mode];
  if (b) b.setAttribute('aria-label', '切换明暗主题（当前：' + THEME_LABEL[mode] + '）');
  try { localStorage.setItem(THEME_KEY, mode); } catch { /* 忽略 */ }
}
$('#btnTheme').addEventListener('click', () => {
  const next = { light: 'dark', dark: 'auto', auto: 'light' }[themeMode()] || 'light';
  applyTheme(next);
  toast('主题已切换：' + THEME_LABEL[next]);
});
if (window.matchMedia) {
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themeMode() === 'auto') applyTheme('auto'); }); } catch { /* 忽略 */ }
}

function sortedLb() {
  let lb = S.lb.slice();
  if (q) { const s = q.toLowerCase(); lb = lb.filter((x) => x.name.toLowerCase().includes(s) || x.id.includes(s)); }
  lb = lb.map((x, i) => ({ ...x, rank: x.rank || 0 }));
  // rank 用全量排名固定
  const rankMap = new Map(S.lb.slice().sort((a, b) => b.score - a.score).map((x, i) => [x.id, i + 1]));
  lb.forEach((x) => { x.rank = rankMap.get(x.id); });
  const k = sortK;
  lb.sort((a, b) => {
    let va = a[k], vb = b[k];
    if (k === 'name') return sortDir * String(va).localeCompare(String(vb), 'zh');
    return sortDir * ((va || 0) - (vb || 0));
  });
  return lb;
}

function renderHead() {
  const f = S.fraud;
  $('#lede').innerHTML = `共 <b>${S.students.length}</b> 位同学 · <b>${S.totalOrders}</b> 条模拟订单 · 已标出 <b>${S.flaggedCount}</b> 条异常评价 ·
    规则公开：<b>履约 60</b> + <b>好评 25</b> + <b>活跃 15</b>`;
  $('#seedTxt').textContent = S.seed;
  $('#capInfo').textContent = `${S.students.length} 人 · ${S.totalOrders} 单`;
}

function renderRows() {
  const lb = sortedLb();
  $('#rows').innerHTML = lb.map((x) => {
    const cls = x.score >= 80 ? 'hi' : (x.score >= 60 ? 'mid' : 'lo');
    const flag = x.abnormal > 0 ? ' flag' : '';
    return `<tr data-sid="${x.id}" class="${sel === x.id ? 'sel' : ''}${flag}">
      <td class="rank num">${x.rank}</td>
      <td class="name">${esc(x.name)}<small>${x.id} · ${esc(x.building)}</small></td>
      <td><span class="score ${cls} num">${x.score.toFixed(1)}</span></td>
      <td class="num">${PCT(x.fulfillRate)} <span class="den">${x.done}/${x.total}</span></td>
      <td class="num">${PCT(x.ratingRate)} <span class="den">${x.good}/${x.received || 0}</span></td>
      <td class="num">${x.valid} <span class="den">/ ${x.total}</span></td>
      <td class="num" style="${x.abnormal ? 'color:var(--red);font-weight:600' : 'color:var(--ink-3)'}">${x.abnormal}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="7" class="l muted" style="padding:16px;text-align:center">没有匹配的同学。</td></tr>`;
  $$('#mx th').forEach((th) => { th.classList.remove('asc', 'desc'); if (th.dataset.k === sortK) th.classList.add(sortDir < 0 ? 'desc' : 'asc'); });
}

function renderCalc() {
  const x = S.lb.find((s) => s.id === sel) || S.lb[0];
  if (!x) { $('#calc').innerHTML = '<div class="muted">选一位同学查看拆解。</div>'; return; }
  const pct = (v, max) => Math.max(0, Math.min(100, (v / max) * 100));
  const color = x.score >= 80 ? 'var(--green)' : (x.score >= 60 ? 'var(--blue)' : 'var(--red)');
  $('#calcTag').textContent = `${x.id} · ${x.name}`;
  $('#calc').innerHTML = `
    <div class="who"><h3>${esc(x.name)}</h3><span class="bld">${esc(x.building)}</span>
      <span class="big" style="color:${color}">${x.score.toFixed(1)}<small>/ 100</small></span></div>
    <div style="margin-top:10px">
      <div class="bar"><span class="nm">履约分</span><div class="tr"><i style="width:${pct(x.fulfill, 60)}%;background:${color}"></i></div><span class="v">${x.fulfill.toFixed(1)}</span><span class="e">60 × ${x.fulfillRate.toFixed(3)}</span></div>
      <div class="bar"><span class="nm">好评分</span><div class="tr"><i style="width:${pct(x.rating, 25)}%;background:${color}"></i></div><span class="v">${x.rating.toFixed(1)}</span><span class="e">25×( ${x.ratingRate.toFixed(3)} −0.5)×2</span></div>
      <div class="bar"><span class="nm">活跃分</span><div class="tr"><i style="width:${pct(x.active, 15)}%;background:${color}"></i></div><span class="v">${x.active.toFixed(1)}</span><span class="e">15 × min(1, ${x.valid}/20)</span></div>
    </div>
    <div class="kvmini">
      <span>接单 <b>${x.total}</b></span><span>完成 <b>${x.done}</b></span><span>异常单 <b style="color:${x.abnormal ? 'var(--red)' : 'inherit'}">${x.abnormal}</b></span>
      <span>收到评价 <b>${x.received}</b></span><span>好评 <b>${x.good}</b></span><span>差评 <b>${x.bad}</b></span>
    </div>
    <div class="steps"><div style="color:var(--ink-3);font-family:inherit">手算步骤（照公开规则）：</div>${x.steps.map((s) => `<div>${esc(s)}</div>`).join('')}<div style="color:var(--ink-3);font-family:inherit">合计 ${x.fulfill.toFixed(1)} + ${x.rating.toFixed(1)} + ${x.active.toFixed(1)} = ${(x.fulfill + x.rating + x.active).toFixed(1)} → 四舍五入 ${x.score.toFixed(1)}</div></div>
    ${x.flaggedOrders.length ? `<div class="muted" style="margin-top:8px">被标为异常的单（不计入活跃分，也不参与刷分统计）：${x.flaggedOrders.map((id) => `<span class="pill b">${id}</span>`).join('')}</div>` : ''}`;
}

function renderFraud() {
  const f = S.fraud;
  $('#fraudTag').textContent = `${S.flaggedCount} 条被标出`;
  const block = (title, sub, items, cls) => `<div class="fraudrow"><div class="lab ${cls || ''}">${title}<small>${sub}</small></div>
    <div class="rz">${items.length ? items.join('') : '<span class="muted">未发现</span>'}</div></div>`;
  const pairItems = f.pairs.map((p) => `<div><span class="pill">同两人互评</span>${esc(p.pair.split('|').map((id) => (S.lb.find((x) => x.id === id) || {}).name || id).join(' ↔ '))}：${p.orders} 单里 ${p.high} 单互给 4~5 星</div>`);
  const retItems = f.retaliators.map((r) => `<div><span class="pill">低分报复</span>${esc((S.lb.find((x) => x.id === r.from) || {}).name || r.from)} 在收到 ${esc((S.lb.find((x) => x.id === r.to) || {}).name || r.to)} 的低分后 24 小时内回敬低分，共 ${r.times} 次</div>`);
  const altItems = f.alts.map((a) => `<div><span class="pill">小号批量</span>${esc((S.lb.find((x) => x.id === a.helper) || {}).name || a.helper)} 被 ${a.orders} 个「只下过 1 单」的新号连续给 5 星：${a.alts.join('、')}</div>`);
  const rz = (f.reasons || []).slice(0, 6).map((r) => `<div>· ${esc(r.id)}：${esc(r.why)}</div>`).join('');
  $('#fraud').innerHTML = block('① 同两人互评', '同一对 ≥6 单、其中 ≥5 单互给 4~5 星', pairItems) + block('② 低分报复', '收到 1~2 星后 24 小时内回敬低分', retItems) + block('③ 小号批量', '≥3 个只下过 1 单的新号都给同一人 5 星', altItems)
    + `<div class="muted" style="margin-top:8px">判定依据（前 6 条）：</div><div class="rz">${rz || '<span class="muted">无</span>'}</div>`;
}

function renderRule() {
  const f = S.formula;
  $('#ruleBd').innerHTML = `
    <div class="formula">${f.map((x) => `<div class="fcard"><h4>${x.name}<span>${x.max} 分</span></h4><code>${esc(x.expr)}</code><small>${esc(x.how)}</small></div>`).join('')}</div>
    <div class="worked">信用分 = 60 × 履约率
        + 25 × (好评率 − 0.5) × 2      （好评 = 4~5 星；≤0.5 记 0）
        + 15 × min(1, 有效单数 ÷ 20)
履约率 = 完成单数 ÷ 总接单数        分母为 0 记 0 分，不算满分
好评率 = 好评单数 ÷ 收到评价单数      好评 = 4~5 星，差评 = 1~2 星
有效单数 = 总接单数 − 被标异常单数     异常单不计入信用分
结果四舍五入到 1 位小数，区间 0~100</div>
    <p style="margin:10px 0 0;color:var(--ink-2)">刷分怎么处理：被标出的异常单<strong>不计入活跃分</strong>，并在账本里打「异常」标；<strong>信用分不对外</strong>——本页没有导出按钮，也没有任何人可以拿这份分数去做互助之外的事。</p>`;
}

function fmtShort(t) { try { const d = new Date(t); return `${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; } catch { return t; } }

function renderOps() {
  // 数据版本
  const vs = S.versions || [];
  $('#verTag').textContent = `${vs.length} 版 · 保留近 20`;
  $('#verList').innerHTML = vs.length ? vs.map((v) => `<div class="vrow">
      <span class="n">v${v.n}</span>
      <span class="lb">${esc(v.label)}</span>
      <span class="meta">${fmtShort(v.at)} · ${v.students} 人 · ${v.orders} 单</span>
      <span class="sp"></span>
      <span class="acts"><button class="btn sm" type="button" data-vget="${v.n}">查看</button><button class="btn sm" type="button" data-vrestore="${v.n}">回滚</button></span>
    </div>`).join('') : '<span class="muted">还没有版本。</span>';
  // 源代码链接
  const srcs = S.sources || [];
  $('#srcTag').textContent = `${srcs.length} 条`;
  $('#srcList').innerHTML = srcs.length ? srcs.map((s) => `<li>
      <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>
      <span class="muted">${esc(s.url)}</span>
      <span class="sp"></span>
      <button class="btn sm" type="button" data-srcdel="${esc(s.id)}">移除</button>
    </li>`).join('') : '<li class="muted">还没有源代码链接。把仓库地址贴上面，点「上传链接」。</li>';
  // 存储引擎 + 代码版本
  const st = S.storage || {};
  $('#storeTag').textContent = st.engine || 'node:sqlite';
  $('#storeInfo').innerHTML = `存储引擎：<b>${esc(st.engine || 'node:sqlite')}</b> · 文件 <span class="codev">${esc(st.file || '')}</span> · 表 ${esc((st.tables || []).join(' / '))} · 学生 ${st.counts ? st.counts.students : '-'} · 订单 ${st.counts ? st.counts.orders : '-'} · 快照 ${st.counts ? st.counts.snapshots : '-'} · 自检 ${st.ok ? '通过' : '未通过'}`;
  const cv = S.codeVersions || [];
  $('#codeVer').innerHTML = cv.length
    ? `代码版本（git，最近 ${cv.length} 次提交）：` + cv.map((c) => `<span class="codev" title="${esc(c.hash)}">${esc(c.short)}</span> ${esc(c.subject)}`).join(' · ')
    : '代码版本（git）：当前目录没有 git 历史（只读展示用，不影响演示）。';
}

function renderAll() { if (!S) return; renderHead(); renderRows(); renderCalc(); renderFraud(); renderRule(); renderOps(); }

async function refresh(msg) { S = await api('GET', '/api/state'); renderAll(); if (msg) toast(msg); }

/* ---------- 事件 ---------- */
$('#mx').addEventListener('click', (e) => {
  const tr = e.target.closest('tr[data-sid]');
  if (tr) { sel = tr.dataset.sid; renderRows(); renderCalc(); return; }
  const th = e.target.closest('th[data-k]'); if (!th) return;
  const k = th.dataset.k;
  if (sortK === k) sortDir = -sortDir; else { sortK = k; sortDir = (k === 'name' || k === 'rank') ? 1 : -1; }
  renderRows();
});
$('#filter').addEventListener('input', (e) => { q = e.target.value.trim(); renderRows(); });
$('#btnScan').onclick = () => act(async () => {
  const r = await api('POST', '/api/fraud/scan');
  S = await api('GET', '/api/state'); renderAll();
  toast(`识别完成：共 ${r.fraud.flagged} 条异常评价（互评 ${r.fraud.pairs.length} 对 · 报复 ${r.fraud.retaliators.length} 人 · 小号 ${r.fraud.alts.length} 组）`);
});

/* ---------- 数据版本 ---------- */
$('#btnVerSave').onclick = () => act(async () => {
  const label = $('#verLabel').value.trim() || '手动存档';
  const r = await api('POST', '/api/version/save', { label });
  $('#verLabel').value = '';
  S = await api('GET', '/api/state'); renderAll();
  toast(`已留一版：v${r.version}`);
});
$('#verList').addEventListener('click', (e) => {
  const g = e.target.closest('button[data-vget]');
  const r = e.target.closest('button[data-vrestore]');
  if (g) act(async () => {
    const v = await api('POST', '/api/version/get', { n: Number(g.dataset.vget) });
    const d = v.version;
    $('#verDlgTitle').textContent = `v${d.n} · ${d.label} · ${fmtShort(d.at)}`;
    $('#verDlgBody').textContent = JSON.stringify({ n: d.n, at: d.at, label: d.label, students: d.data.students.length, orders: d.data.orders.length, sources: (d.data.sources || []).length, sampleOrders: d.data.orders.slice(0, 3) }, null, 2);
    $('#verDlg').classList.add('show');
  });
  if (r) act(async () => {
    const n = Number(r.dataset.vrestore);
    if (!window.confirm(`回滚到 v${n}？当前状态会先自动存一版，回滚后可再滚回。`)) return;
    const out = await api('POST', '/api/version/restore', { n });
    S = await api('GET', '/api/state'); renderAll();
    toast(`已回滚到 v${out.restored}；回滚前状态已存为 v${out.newVersion}`);
  });
});
$('#verDlgClose').onclick = () => $('#verDlg').classList.remove('show');
$('#verDlg').addEventListener('click', (e) => { if (e.target.id === 'verDlg') $('#verDlg').classList.remove('show'); });

/* ---------- 源代码链接 ---------- */
$('#srcForm').addEventListener('submit', (e) => {
  e.preventDefault();
  act(async () => {
    const url = $('#srcUrl').value.trim();
    const label = $('#srcLabel').value.trim();
    const r = await api('POST', '/api/source', { url, label });
    $('#srcUrl').value = ''; $('#srcLabel').value = '';
    S = r.state || await api('GET', '/api/state'); renderAll();
    toast('已上传源代码链接：' + r.added.label);
  });
});
$('#srcList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-srcdel]'); if (!b) return;
  act(async () => {
    const r = await api('POST', '/api/source/remove', { id: b.dataset.srcdel });
    S = r.state || await api('GET', '/api/state'); renderAll();
    toast('已移除源代码链接');
  });
});

(async function init() {
  sel = 's03';
  applyTheme(themeMode());
  try { S = await api('GET', '/api/state'); renderAll(); } catch (e) { toast('连不上服务：' + e.message, true); }
})();