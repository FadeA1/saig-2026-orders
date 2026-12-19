// 诊断对话前端：原生 JS，无构建、无依赖。
const $ = (id) => document.getElementById(id);
const pad = (n) => (n < 10 ? '0' + n : '' + n);
const state = { questions: [], session: null, idx: 0, picked: null, reportMeta: null, demo: 0 };

async function api(p, opts = {}) {
  const r = await fetch(p, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
  return data;
}
const post = (p, body) => api(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

function labelFor(q, v) {
  const vals = Array.isArray(v) ? v : [v];
  return vals.map((x) => (q.options.find((o) => o.v === x) || {}).label || String(x)).join('、');
}
function show(view) {
  ['chat', 'report', 'cases', 'settings'].forEach((v) => $('view-' + v).classList.toggle('hidden', v !== view));
  document.querySelectorAll('.nav[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'settings') loadAiConfig();
}
function tick() {
  if (!state.session) return;
  const s = Math.max(0, Math.floor((Date.now() - new Date(state.session.startedAt)) / 1000));
  $('clock').textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  $('clock').style.color = s > 1200 ? 'var(--accent)' : '';
}
function syncHead() {
  $('sid').textContent = state.session ? state.session.id : '—';
  const done = state.questions.filter((q) => {
    const v = state.session && state.session.answers[q.key];
    return Array.isArray(v) ? v.length > 0 : Boolean(v);
  }).length;
  $('qcount').textContent = done + ' / ' + state.questions.length;
  $('pbar').style.width = (done / state.questions.length * 100) + '%';
  $('clock').textContent = state.session ? (state.reportMeta ? pad(Math.floor(state.reportMeta.elapsedSec / 60)) + ':' + pad(state.reportMeta.elapsedSec % 60) : $('clock').textContent) : '00:00';
}
function renderThread() {
  const box = $('thread');
  box.innerHTML = '';
  if (!state.session) return;
  state.questions.forEach((q) => {
    const v = state.session.answers[q.key];
    const ok = Array.isArray(v) ? v.length > 0 : Boolean(v);
    if (!ok) return;
    const d = document.createElement('div');
    d.className = 'thread-item';
    d.innerHTML = '<div class="tno">Q' + pad(q.no) + '</div><div><div class="tq">' + esc(q.title) + '</div><div class="ta">' + esc(labelFor(q, v)) + '</div></div>';
    box.appendChild(d);
  });
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function renderQuestion() {
  const q = state.questions[state.idx];
  $('done').classList.add('hidden');
  $('current').classList.remove('hidden');
  if (!q) {
    $('current').classList.add('hidden');
    $('done').classList.remove('hidden');
    return;
  }
  $('qno').textContent = '问题 ' + pad(q.no) + ' / ' + pad(state.questions.length) + (q.type === 'multi' ? ' · 多选，最多 ' + q.max + ' 项' : ' · 单选');
  $('qtitle').textContent = q.title;
  const box = $('qopts');
  box.innerHTML = '';
  state.picked = q.type === 'multi' ? [] : null;
  q.options.forEach((o) => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.innerHTML = '<span class="ok">' + (q.type === 'multi' ? '□' : '○') + '</span>' + esc(o.label);
    b.onclick = () => {
      if (q.type === 'multi') {
        const i = state.picked.indexOf(o.v);
        if (i >= 0) state.picked.splice(i, 1);
        else if (state.picked.length < q.max) state.picked.push(o.v);
      } else state.picked = o.v;
      [...box.children].forEach((el, k) => {
        const on = q.type === 'multi' ? state.picked.includes(q.options[k].v) : state.picked === q.options[k].v;
        el.classList.toggle('sel', on);
        el.querySelector('.ok').textContent = q.type === 'multi' ? (on ? '■' : '□') : (on ? '●' : '○');
      });
      $('qhint').textContent = q.type === 'multi' ? '已选 ' + state.picked.length + ' / ' + q.max : '';
    };
    box.appendChild(b);
  });
  $('qhint').textContent = '';
  $('next').textContent = q.type === 'multi' ? '确认并下一题' : '确认并下一题';
}

async function submitCurrent() {
  const q = state.questions[state.idx];
  const v = state.picked;
  const ok = Array.isArray(v) ? v.length > 0 : Boolean(v);
  if (!ok) { $('qhint').textContent = '请先选择一项'; return; }
  $('next').disabled = true;
  try {
    const r = await post('/api/session/' + state.session.id + '/answer', { key: q.key, value: v });
    state.session = r.session;
    state.idx++;
    syncHead(); renderThread(); renderQuestion();
  } catch (e) { $('qhint').textContent = e.message; }
  finally { $('next').disabled = false; }
}

async function generate() {
  $('gen').disabled = true;
  try {
    const r = await post('/api/session/' + state.session.id + '/report', {});
    state.reportMeta = r.meta;
    state.report = r.report;
    $('report-title').textContent = r.meta.company + ' · 诊断报告';
    $('report-meta').innerHTML =
      '报告编号 ' + esc(r.meta.reportId) + ' ｜ 诊断用时 ' + esc(r.meta.elapsedSec) + ' 秒 ｜ 问题 ' + r.meta.questionCount + ' 个 ｜ 建议 ' + r.report.agents.length + ' 项 ｜ 生成 ' + esc(r.meta.finishedAt.slice(0, 16).replace('T', ' ')) +
      '<br>价格区间：' + r.report.agents.map((a) => esc(a.name) + ' ' + esc(a.price.min) + '–' + esc(a.price.max) + ' 元').join(' ｜ ') + '（逐项依据见报告正文）';
    $('report-frame').src = '/api/session/' + state.session.id + '/report.view';
    syncHead();
    show('report');
  } catch (e) { alert('生成失败：' + e.message); }
  finally { $('gen').disabled = false; }
}

async function loadCases() {
  const r = await api('/api/cases');
  const box = $('case-list');
  box.innerHTML = '';
  r.cases.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'case';
    d.innerHTML = '<div class="cid">SAMPLE ' + pad(i + 1) + ' · ' + esc(c.reportId) + '</div>' +
      '<h3>' + esc(c.company) + '</h3><p>' + esc(c.note) + '</p>' +
      '<div class="row"><a href="/api/cases/' + c.id + '/report.view" target="_blank">查看报告</a>' +
      '<a href="/api/cases/' + c.id + '/report.md">下载 MD</a>' +
      '<a href="/api/cases/' + c.id + '/report.html">下载 HTML</a></div>';
    box.appendChild(d);
  });
}

// 演示回放：用真实 API 逐步提交预置答案，得到的界面与输出都是引擎真实结果。
async function replay(n) {
  const c = await api('/api/cases/case-03/answers');
  const s = await post('/api/session', { company: c.company });
  state.session = s.session;
  $('company').value = c.company;
  const qs = state.questions;
  const stopAt = n === 2 ? 4 : qs.length;
  for (let i = 0; i < stopAt; i++) {
    const r = await post('/api/session/' + state.session.id + '/answer', { key: qs[i].key, value: c.answers[qs[i].key] });
    state.session = r.session;
  }
  state.idx = stopAt;
  syncHead(); renderThread(); renderQuestion();
  if (n >= 4) {
    const g = await post('/api/session/' + state.session.id + '/report', {});
    state.reportMeta = g.meta; state.report = g.report;
    $('report-title').textContent = g.meta.company + ' · 诊断报告';
    $('report-meta').innerHTML = '报告编号 ' + esc(g.meta.reportId) + ' ｜ 诊断用时 ' + esc(g.meta.elapsedSec) + ' 秒 ｜ 问题 ' + g.meta.questionCount + ' 个 ｜ 建议 ' + g.report.agents.length + ' 项';
    $('report-frame').src = '/api/session/' + state.session.id + '/report.view';
  }
  if (n === 4) show('report');
  if (n === 5) { await loadCases(); show('cases'); }
}

async function init() {
  const cfg = await api('/api/config');
  state.questions = cfg.questions;
  const demo = Number(new URLSearchParams(location.search).get('demo') || 0);
  state.demo = demo;
  await loadCases();
  document.querySelectorAll('.nav[data-view]').forEach((b) => b.onclick = () => show(b.dataset.view));
  $('themeToggle').onclick = toggleTheme;
  $('ai-save').onclick = saveAiConfig;
  applyTheme(localStorage.getItem('dx31-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('next').onclick = submitCurrent;
  $('gen').onclick = generate;
  $('dl-md').onclick = () => { if (state.session) location.href = '/api/session/' + state.session.id + '/report.md'; };
  $('dl-html').onclick = () => { if (state.session) location.href = '/api/session/' + state.session.id + '/report.html'; };
  $('print').onclick = () => $('report-frame').contentWindow.focus();
  setInterval(tick, 1000);

  if (demo >= 2 && demo <= 5) return replay(demo);
  const s = await post('/api/session', { company: '' });
  state.session = s.session;
  syncHead(); renderThread(); renderQuestion();
}

init().catch((e) => { $('qtitle').textContent = '载入失败：' + e.message; });

/* ---------- 主题 ---------- */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('dx31-theme', t); } catch (e) {}
}
function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}

/* ---------- AI 设置 ---------- */
async function loadAiConfig() {
  try {
    const c = await api('/api/ai/config');
    $('ai-status').textContent = c.hasKey ? ('已配置 ' + c.keyMask + (c.model ? ' · ' + c.model : '')) : '未配置（本地模板模式，全流程可用）';
  } catch (e) { $('ai-status').textContent = '读取失败'; }
}
async function saveAiConfig() {
  const body = { adminPass: $('ai-pass').value.trim() };
  if ($('ai-base').value.trim()) body.base = $('ai-base').value.trim();
  if ($('ai-key').value.trim()) body.key = $('ai-key').value.trim();
  if ($('ai-model').value.trim()) body.model = $('ai-model').value.trim();
  const msg = $('ai-msg');
  try {
    const r = await post('/api/ai/config', body);
    msg.textContent = '已保存 · ' + (r.hasKey ? 'AI 润色已启用' : '未配置 Key');
    msg.style.color = 'var(--signal)';
    $('ai-key').value = ''; $('ai-pass').value = '';
    loadAiConfig();
  } catch (e) { msg.textContent = e.message; msg.style.color = 'var(--accent)'; }
}
