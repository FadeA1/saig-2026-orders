// 离线单文件演示台的前端逻辑：零依赖、无网络请求，直接调用内嵌的同一诊断引擎。
(function () {
  'use strict';
  const E = window.ENGINE;
  const SAMPLES = JSON.parse(document.getElementById('sample-data').textContent);
  const SHOTS = JSON.parse(document.getElementById('shot-data').textContent);
  const $ = (id) => document.getElementById(id);
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const state = {
    idx: 0, answers: E.emptyAnswers(), picked: null,
    startedAt: new Date(), meta: null, report: null,
    reportMd: '', reportHtml: '', demoTimer: null, demoStep: 0
  };

  function show(view) {
    ['chat', 'report', 'cases', 'shots'].forEach((v) => $('view-' + v).classList.toggle('hidden', v !== view));
    document.querySelectorAll('.nav').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    if (view === 'shots' && !$('shot-list').children.length) renderShots();
    window.scrollTo(0, 0);
  }

  function tick() {
    const s = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
    $('clock').textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60);
    $('clock').style.color = s > 1200 ? 'var(--accent)' : '';
  }

  function doneCount() {
    return E.QUESTIONS.filter((q) => {
      const v = state.answers[q.key];
      return Array.isArray(v) ? v.length > 0 : Boolean(v);
    }).length;
  }

  function syncHead() {
    const done = doneCount();
    $('qcount').textContent = done + ' / ' + E.QUESTION_COUNT;
    $('pbar').style.width = (done / E.QUESTION_COUNT * 100) + '%';
    if (state.meta) $('clock').textContent = pad(Math.floor(state.meta.elapsedSec / 60)) + ':' + pad(state.meta.elapsedSec % 60);
  }

  function renderThread() {
    const box = $('thread');
    box.innerHTML = '';
    E.QUESTIONS.forEach((q) => {
      const v = state.answers[q.key];
      const ok = Array.isArray(v) ? v.length > 0 : Boolean(v);
      if (!ok) return;
      const d = document.createElement('div');
      d.className = 'thread-item';
      d.innerHTML = '<div class="tno">Q' + pad(q.no) + '</div><div><div class="tq">' + esc(q.title) + '</div><div class="ta">' + esc(E.labelOf(q.key, v)) + '</div></div>';
      box.appendChild(d);
    });
  }

  function paintOptions() {
    const q = E.QUESTIONS[state.idx];
    if (!q) return;
    const box = $('qopts');
    [...box.children].forEach((el, k) => {
      const on = q.type === 'multi' ? (state.picked || []).includes(q.options[k].v) : state.picked === q.options[k].v;
      el.classList.toggle('sel', on);
      el.querySelector('.ok').textContent = q.type === 'multi' ? (on ? '■' : '□') : (on ? '●' : '○');
    });
    $('qhint').textContent = q.type === 'multi' ? '已选 ' + (state.picked || []).length + ' / ' + q.max : '';
  }

  function renderQuestion() {
    const q = E.QUESTIONS[state.idx];
    $('done').classList.add('hidden');
    $('current').classList.remove('hidden');
    if (!q) {
      $('current').classList.add('hidden');
      $('done').classList.remove('hidden');
      return;
    }
    $('qno').textContent = '问题 ' + pad(q.no) + ' / ' + pad(E.QUESTION_COUNT) + (q.type === 'multi' ? ' · 多选，最多 ' + q.max + ' 项' : ' · 单选');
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
        paintOptions();
      };
      box.appendChild(b);
    });
    $('qhint').textContent = '';
  }

  function submit(value) {
    const q = E.QUESTIONS[state.idx];
    const v = value === undefined ? state.picked : value;
    const ok = Array.isArray(v) ? v.length > 0 : Boolean(v);
    if (!q || !ok) { $('qhint').textContent = '请先选择一项'; return false; }
    state.answers[q.key] = Array.isArray(v) ? v.slice() : v;
    state.idx++;
    syncHead(); renderThread(); renderQuestion();
    return true;
  }

  function setReportFrame(html) {
    const f = $('report-frame');
    f.removeAttribute('src');
    f.srcdoc = html;
  }

  function metaText(meta, report, extra) {
    const lines = [
      '报告编号 ' + esc(meta.reportId) + ' ｜ 诊断用时 ' + meta.elapsedSec + ' 秒 ｜ 问题 ' + meta.questionCount + ' 个 ｜ 建议 ' + report.agents.length + ' 项',
      '价格区间：' + report.agents.map((a) => esc(a.name) + ' ¥' + a.price.min.toLocaleString('zh-CN') + '–' + a.price.max.toLocaleString('zh-CN')).join(' ｜ ') + '（逐项依据见报告正文）'
    ];
    if (extra) lines.unshift(extra);
    return lines.join('<br>');
  }

  function generate() {
    if (doneCount() < E.QUESTION_COUNT) { alert('请先答完 8 个问题'); return; }
    const finishedAt = new Date();
    const elapsedSec = Math.max(1, Math.floor((finishedAt - state.startedAt) / 1000));
    state.meta = {
      reportId: 'DX-' + String(Date.now()).slice(-6),
      company: $('company').value.trim() || '未填写企业名称',
      caseNote: '',
      startedAt: state.startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      elapsedSec, questionCount: E.QUESTION_COUNT
    };
    state.report = E.diagnose(state.answers);
    state.reportMd = E.renderMarkdown(state.report, state.meta);
    state.reportHtml = E.renderHtml(state.report, state.meta);
    $('report-title').textContent = state.meta.company + ' · 诊断报告';
    $('report-meta').innerHTML = metaText(state.meta, state.report) +
      '<br>红线扫描「不承诺收益数字」：<b>' + (E.benefitHits(state.reportMd).length === 0 ? '通过（0 处命中）' : '未通过') + '</b>';
    $('report-frame-label').textContent = '实时生成';
    syncHead(); setReportFrame(state.reportHtml); show('report');
  }

  function download(filename, text, type) {
    const blob = new Blob(['\ufeff' + text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function renderCases() {
    const box = $('case-list');
    box.innerHTML = '';
    SAMPLES.forEach((c, i) => {
      const d = document.createElement('div');
      d.className = 'case';
      d.innerHTML = '<div class="cid">SAMPLE ' + pad(i + 1) + ' · ' + esc(c.reportId) + '</div>' +
        '<h3>' + esc(c.company) + '</h3><p>' + esc(c.note) + '</p>' +
        '<div class="row"><button data-act="view" data-i="' + i + '">查看报告</button>' +
        '<button data-act="md" data-i="' + i + '">下载 MD</button>' +
        '<button data-act="html" data-i="' + i + '">下载 HTML</button></div>';
      box.appendChild(d);
    });
    box.querySelectorAll('button').forEach((b) => b.onclick = () => {
      const c = SAMPLES[Number(b.dataset.i)];
      if (b.dataset.act === 'md') return download(c.reportId + '.md', c.md, 'text/markdown;charset=utf-8');
      if (b.dataset.act === 'html') return download(c.reportId + '.html', c.html, 'text/html;charset=utf-8');
      const report = E.diagnose(c.answers);
      const meta = { reportId: c.reportId, company: c.company, caseNote: c.note, elapsedSec: 0, questionCount: E.QUESTION_COUNT };
      state.reportMd = c.md; state.reportHtml = c.html;
      $('report-title').textContent = c.company + ' · 样例报告';
      $('report-meta').innerHTML = metaText(meta, report, '样例报告 · 虚构企业 · 由同一诊断引擎按预置答案生成');
      $('report-frame-label').textContent = '样例 ' + c.reportId;
      setReportFrame(c.html); show('report');
    });
  }

  function renderShots() {
    const box = $('shot-list');
    box.innerHTML = '';
    SHOTS.forEach((s, i) => {
      const f = document.createElement('figure');
      f.className = 'shot';
      f.innerHTML = '<div class="shot-no">关键截图 ' + pad(i + 1) + ' / 5</div>' +
        '<img src="data:image/png;base64,' + s.data + '" alt="' + esc(s.caption) + '" loading="lazy">' +
        '<figcaption>' + esc(s.caption) + '</figcaption>';
      f.querySelector('img').onclick = () => {
        $('lightbox-img').src = 'data:image/png;base64,' + s.data;
        $('lightbox').classList.remove('hidden');
      };
      box.appendChild(f);
    });
  }

  function reset() {
    stopDemo();
    state.idx = 0; state.answers = E.emptyAnswers(); state.picked = null;
    state.startedAt = new Date(); state.meta = null; state.report = null;
    state.reportMd = ''; state.reportHtml = '';
    $('clock').style.color = '';
    syncHead(); renderThread(); renderQuestion(); show('chat'); tick();
  }

  function stopDemo() {
    if (state.demoTimer) { clearInterval(state.demoTimer); state.demoTimer = null; }
    $('btn-demo').textContent = '5 分钟演示';
  }

  // 一键演示：按预置答案逐题提交，走的是与手动操作完全相同的提交与报告生成路径。
  function startDemo() {
    if (state.demoTimer) return stopDemo();
    reset();
    const c = E.CASES.find((x) => x.id === 'case-03') || E.CASES[0];
    $('company').value = c.company;
    $('btn-demo').textContent = '停止演示';
    state.demoStep = 0;
    state.demoTimer = setInterval(() => {
      const q = E.QUESTIONS[state.demoStep];
      if (!q) {
        stopDemo();
        generate();
        return;
      }
      state.picked = Array.isArray(c.answers[q.key]) ? c.answers[q.key].slice() : c.answers[q.key];
      paintOptions();
      // 先让选项高亮一帧，再提交，老师能看到「选择 → 确认」的过程
      setTimeout(() => { if (state.demoTimer) submit(state.picked); }, 260);
      state.demoStep++;
    }, 720);
  }

  function printReport() {
    if (!state.reportHtml) { alert('请先生成报告'); return; }
    try {
      $('report-frame').contentWindow.focus();
      $('report-frame').contentWindow.print();
    } catch (e) {
      const w = window.open('', '_blank');
      if (w) { w.document.write(state.reportHtml); w.document.close(); w.print(); }
      else alert('打印被浏览器拦截，请用「下载 HTML」后打开打印');
    }
  }

  function init() {
    $('sid').textContent = 'DX-' + String(Date.now()).slice(-6);
    document.querySelectorAll('.nav').forEach((b) => b.onclick = () => show(b.dataset.view));
    $('next').onclick = () => submit();
    $('gen').onclick = generate;
    $('btn-reset').onclick = reset;
    $('btn-demo').onclick = startDemo;
    $('dl-md').onclick = () => state.reportMd ? download(($('report-frame-label').textContent === '实时生成' ? state.meta.reportId : '样例报告') + '.md', state.reportMd, 'text/markdown;charset=utf-8') : alert('请先生成报告');
    $('dl-html').onclick = () => state.reportHtml ? download(($('report-frame-label').textContent === '实时生成' ? state.meta.reportId : '样例报告') + '.html', state.reportHtml, 'text/html;charset=utf-8') : alert('请先生成报告');
    $('print').onclick = printReport;
    $('lightbox').onclick = () => $('lightbox').classList.add('hidden');
    renderCases();
    syncHead(); renderThread(); renderQuestion();
    setInterval(tick, 1000); tick();
    // 给老师看时可在网址后加 ?demo=1 直接自动播放一遍完整流程
    if (new URLSearchParams(location.search).get('demo') === '1') setTimeout(startDemo, 300);
  }

  // 脚本位于 body 末尾但 lightbox 在其后，需等 DOM 解析完成再初始化
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
