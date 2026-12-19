// 大客流风险识别与预警 · 看板前端（原生 JS，零依赖）
// 两种运行方式：本地服务（真实推理，导师可换图）/ standalone.html（内嵌预计算结果，双击即看）。
(function () {
  'use strict';
  const OFF = window.__OFFLINE__ || null;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number(n || 0).toLocaleString('zh-CN');
  const COLORS = ['#3f82c8', '#d6b23c', '#d98037', '#cf453f'];
  const LEVELS = ['蓝', '黄', '橙', '红'];
  const LEVEL_DESC = ['通畅，常规巡视', '关注，提示复核', '较拥挤，提示复核', '接近饱和，提示复核'];

  const S = {
    image: '', imgName: '', result: null, prevBoxes: null,
    roi: null, gate: null, drawMode: null, drag: null,
    showBoxes: true, showHeat: true,
    reviewed: null, busy: false
  };

  function thresholds() {
    return { blue: 0, yellow: clamp($('t-yellow').value, 0.01, 1), orange: clamp($('t-orange').value, 0.01, 1), red: clamp($('t-red').value, 0.01, 1) };
  }
  function clamp(v, lo, hi) { const n = Number(v); return isNaN(n) ? lo : Math.min(hi, Math.max(lo, n)); }
  function levelOf(peak, t) { return peak >= t.red ? 3 : peak >= t.orange ? 2 : peak >= t.yellow ? 1 : 0; }
  function badge(el, lv) { el.className = 'lv lv-' + ['blue', 'yellow', 'orange', 'red'][lv]; el.textContent = LEVELS[lv]; }

  async function api(p, body) {
    if (body) {
      const r = await fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
      return j;
    }
    const r = await fetch(p);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  function setImage(dataUrl, name) {
    S.image = dataUrl; S.imgName = name;
    $('stage-img').src = dataUrl;
    $('img-name').textContent = name;
    S.result = null; S.reviewed = null; S.prevBoxes = null;
    $('review-count').value = '';
    $('review-note').textContent = '未经人工复核前，所有数值仅为提示，不作为处置依据。';
  }

  async function analyze(keepPrev) {
    if (!S.image) { alert('请先导入或选择一张图片'); return; }
    if (S.busy) return;
    S.busy = true; $('btn-run').disabled = true;
    const payload = {
      image: S.image, name: S.imgName,
      roi: S.roi, gate: S.gate,
      scoreThreshold: clamp($('score').value, 0.05, 0.95),
      mode: $('mode').value,
      prevBoxes: keepPrev === false ? null : S.prevBoxes
    };
    try {
      let r;
      if (OFF) {
        const hit = OFF.samples.find((s) => s.image === S.image);
        if (!hit) throw new Error('离线演示台仅支持内嵌样例图片；导师换图测请运行本地程序（start.bat）');
        r = JSON.parse(JSON.stringify(hit.result));
        r.elapsedMs = hit.result.elapsedMs;
      } else {
        r = await api('/api/analyze', payload);
      }
      S.result = r;
      S.prevBoxes = r.boxes.map((b) => b.slice());
      S.reviewed = null;
      $('review-count').value = '';
      $('head-time').textContent = r.elapsedMs + ' ms';
      $('head-mode').textContent = OFF ? '离线演示' : (r.mode === 'fine' ? '精细复核' : '本地离线');
      $('sys-count').textContent = r.count;
      $('head-count').textContent = r.count;
      $('peak').textContent = Number(r.peakDensity).toFixed(3);
      $('roi-count').textContent = r.roiCount;
      renderGates(r.gates);
      recompute();
    } catch (e) {
      alert('分析失败：' + e.message);
    } finally {
      S.busy = false; $('btn-run').disabled = false;
    }
  }

  // 阈值、复核值、推演假设变化只做前端确定性重算，不重新推理
  function recompute() {
    if (!S.result) return;
    const t = thresholds(), r = S.result;
    const peak = Number(r.peakDensity);
    const lv = levelOf(peak, t);
    badge($('level-badge'), lv); badge($('level-big'), lv);
    $('r-blue').textContent = '0 – ' + t.yellow.toFixed(2);
    $('r-yellow').textContent = t.yellow.toFixed(2) + ' – ' + t.orange.toFixed(2);
    $('r-orange').textContent = t.orange.toFixed(2) + ' – ' + t.red.toFixed(2);
    $('r-red').textContent = '≥ ' + t.red.toFixed(2);
    $('head-count').textContent = S.reviewed === null ? r.count : S.reviewed;
    draw();
    drawTrend();
  }

  function renderGates(gates) {
    if (!gates || !gates.length) {
      $('gate-list').innerHTML = '未划定出入口线；划一条线后，用相邻两帧图片的提示框中心点跨线方向统计进出（仅提示）。';
      return;
    }
    $('gate-list').innerHTML = gates.map((g) =>
      '<div>出入口 <b>' + esc(g.label) + '</b>：进入 <b>' + g.in + '</b> 人 · 离开 <b>' + g.out + '</b> 人 <span>（由相邻两帧提示框中心点跨线推得，仅提示，需人工复核）</span></div>'
    ).join('');
  }
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // ---- Canvas：热力图 / 提示框 / 统计区域 / 出入口线 ----
  function draw() {
    const img = $('stage-img'), cv = $('stage-canvas');
    if (!img.naturalWidth && !img.width) return;
    const w = img.clientWidth, h = img.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d'); c.scale(dpr, dpr); c.clearRect(0, 0, w, h);
    const t = thresholds(), r = S.result;
    if (r && S.showHeat && r.density) {
      const { cols, rows, grid } = r.density;
      const cw = w / cols, ch = h / rows;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const v = Number((grid[j] || [])[i] || 0);
        if (v <= 0.001) continue;
        const lv = levelOf(v, t);
        c.globalAlpha = Math.min(0.78, 0.28 + v * 0.9);
        c.fillStyle = COLORS[lv];
        c.fillRect(i * cw, j * ch, cw + 0.5, ch + 0.5);
      }
      c.globalAlpha = 1;
      // 网格细线，保持印刷质感
      c.strokeStyle = 'rgba(126,168,203,.12)'; c.lineWidth = 0.5;
      for (let i = 1; i < cols; i++) { c.beginPath(); c.moveTo(i * cw, 0); c.lineTo(i * cw, h); c.stroke(); }
      for (let j = 1; j < rows; j++) { c.beginPath(); c.moveTo(0, j * ch); c.lineTo(w, j * ch); c.stroke(); }
    }
    if (r && S.showBoxes) {
      c.strokeStyle = '#cf453f'; c.lineWidth = 1.2; c.font = '10px ui-monospace,Consolas,monospace';
      r.boxes.forEach((b) => {
        const x = b[0] * w, y = b[1] * h, bw = (b[2] - b[0]) * w, bh = (b[3] - b[1]) * h;
        c.strokeRect(x, y, bw, bh);
      });
    }
    if (S.roi) {
      c.strokeStyle = '#55cfe0'; c.lineWidth = 2; c.setLineDash([6, 4]);
      c.strokeRect(S.roi[0] * w, S.roi[1] * h, S.roi[2] * w, S.roi[3] * h);
      c.setLineDash([]);
      c.fillStyle = '#55cfe0'; c.font = '11px ui-monospace,Consolas,monospace';
      c.fillText('统计区域', S.roi[0] * w + 4, S.roi[1] * h + 14);
    }
    if (S.gate) {
      c.strokeStyle = '#d98037'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(S.gate[0] * w, S.gate[1] * h); c.lineTo(S.gate[2] * w, S.gate[3] * h); c.stroke();
      c.fillStyle = '#d98037'; c.font = '11px ui-monospace,Consolas,monospace';
      c.fillText('出入口', S.gate[0] * w + 4, S.gate[1] * h - 5);
    }
    if (S.drag && S.drawMode) {
      const d = S.drag;
      c.strokeStyle = '#55cfe0'; c.lineWidth = 1.5; c.setLineDash([4, 3]);
      if (S.drawMode === 'roi') c.strokeRect(Math.min(d.x0, d.x1) * w, Math.min(d.y0, d.y1) * h, Math.abs(d.x1 - d.x0) * w, Math.abs(d.y1 - d.y0) * h);
      else { c.beginPath(); c.moveTo(d.x0 * w, d.y0 * h); c.lineTo(d.x1 * w, d.y1 * h); c.stroke(); }
      c.setLineDash([]);
    }
  }

  function drawTrend() {
    const cv = $('trend'), c = cv.getContext('2d');
    const w = cv.clientWidth || 600, h = 230, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * dpr; cv.height = h * dpr; c.scale(dpr, dpr);
    c.clearRect(0, 0, w, h);
    const t = thresholds(), r = S.result;
    const base = S.reviewed === null ? r.count : S.reviewed;
    const flow = Number($('flow').value) || 0, cap = Math.max(1, Number($('cap').value) || 120);
    const pts = [base];
    for (let m = 1; m <= 10; m++) pts.push(Math.min(cap, Math.max(0, Math.round(base + flow * m))));
    const max = Math.max(cap, ...pts) * 1.05, L = 46, R = 14, T = 16, B = 34;
    const px = (i) => L + (w - L - R) * i / 10;
    const py = (v) => h - B - (h - T - B) * v / max;
    c.strokeStyle = '#1b2833'; c.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const y = T + (h - T - B) * k / 4;
      c.beginPath(); c.moveTo(L, y); c.lineTo(w - R, y); c.stroke();
      c.fillStyle = '#93a7ba'; c.font = '10px ui-monospace,Consolas,monospace';
      c.fillText(String(Math.round(max * (4 - k) / 4)), 6, y + 3);
    }
    // 阈值横线（容量口径换算）
    [t.yellow, t.orange, t.red].forEach((v, k) => {
      const y = py(v * cap);
      c.strokeStyle = COLORS[k + 1]; c.setLineDash([4, 4]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(L, y); c.lineTo(w - R, y); c.stroke(); c.setLineDash([]);
    });
    c.strokeStyle = '#e7eef5'; c.lineWidth = 2; c.beginPath();
    pts.forEach((v, i) => i ? c.lineTo(px(i), py(v)) : c.moveTo(px(i), py(v)));
    c.stroke();
    pts.forEach((v, i) => {
      const lv = levelOf(v / cap, t);
      c.fillStyle = COLORS[lv]; c.beginPath(); c.arc(px(i), py(v), 3.5, 0, Math.PI * 2); c.fill();
      if (i > 0) { c.fillStyle = '#93a7ba'; c.font = '10px ui-monospace,Consolas,monospace'; c.fillText('+' + i, px(i) - 7, h - 14); }
    });
    const endLv = levelOf(pts[10] / cap, t);
    $('trend-foot').innerHTML = '推演假设：每分钟净流入 ' + flow + ' 人 · 容量 ' + cap + ' 人 ｜ 当前 ' + base +
      ' 人 → 第 10 分钟 ' + pts[10] + ' 人（' + LEVELS[endLv] + '）' +
      '<br>这是基于假设的确定性外推，不是预测承诺；仅作提示，须人工复核，系统不自动定性、不自动处置。';
  }

  // ---- 交互 ----
  function relPos(e) {
    const r = $('stage-img').getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  }
  function bindStage() {
    const st = $('stage');
    st.addEventListener('pointerdown', (e) => {
      if (!S.drawMode) return;
      const [x, y] = relPos(e); S.drag = { x0: x, y0: y, x1: x, y1: y };
      st.setPointerCapture(e.pointerId);
    });
    st.addEventListener('pointermove', (e) => { if (S.drag) { const [x, y] = relPos(e); S.drag.x1 = x; S.drag.y1 = y; draw(); } });
    st.addEventListener('pointerup', () => {
      if (!S.drag) return;
      const d = S.drag; S.drag = null;
      if (S.drawMode === 'roi') {
        const x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1);
        const w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
        if (w > 0.03 && h > 0.03) {
          S.roi = [x, y, w, h];
          $('roi-info').textContent = '统计区域：(' + x.toFixed(2) + ',' + y.toFixed(2) + ') ' + (w * 100).toFixed(0) + '%×' + (h * 100).toFixed(0) + '%';
        }
      } else {
        S.gate = [d.x0, d.y0, d.x1, d.y1];
        $('gate-info').textContent = '出入口线：已划定';
      }
      S.drawMode = null; $('btn-roi').classList.remove('on'); $('btn-gate').classList.remove('on');
      $('stage-hint').style.display = 'none'; $('stage').style.cursor = 'crosshair';
      draw();
      if (S.result) analyze(false);
    });
  }
  function arm(mode) {
    S.drawMode = mode;
    $('btn-roi').classList.toggle('on', mode === 'roi');
    $('btn-gate').classList.toggle('on', mode === 'gate');
    $('stage-hint').style.display = 'block';
    $('stage-hint').textContent = mode === 'roi' ? '按住鼠标拖出一个矩形，作为人数统计区域' : '按住鼠标拖一条线，作为出入口统计线';
  }

  function bindSamples(list) {
    const box = $('sample-list'); box.innerHTML = '';
    list.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === 0 ? ' on' : ''); b.textContent = s.name; b.dataset.i = String(i);
      b.onclick = () => {
        box.querySelectorAll('.chip').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        setImage(s.image, s.name);
        analyze(false);
      };
      box.appendChild(b);
    });
    if (list.length) { setImage(list[0].image, list[0].name); analyze(false); }
  }

  async function init() {
    const cfg = OFF ? OFF.config : await api('/api/config');
    if (cfg.thresholds) {
      $('t-yellow').value = cfg.thresholds.yellow; $('t-orange').value = cfg.thresholds.orange; $('t-red').value = cfg.thresholds.red;
    }
    if (cfg.defaultScore) $('score').value = cfg.defaultScore;
    const samples = OFF ? OFF.samples.map((s) => ({ name: s.name, image: s.image })) : (await api('/api/samples')).samples;
    bindSamples(samples);
    bindStage();
    $('btn-roi').onclick = () => arm('roi');
    $('btn-gate').onclick = () => arm('gate');
    $('btn-boxes').onclick = () => { S.showBoxes = !S.showBoxes; $('btn-boxes').classList.toggle('on', S.showBoxes); draw(); };
    $('btn-heat').onclick = () => { S.showHeat = !S.showHeat; $('btn-heat').classList.toggle('on', S.showHeat); draw(); };
    $('btn-run').onclick = () => analyze(true);
    ['t-yellow', 't-orange', 't-red', 'flow', 'cap'].forEach((id) => $(id).addEventListener('input', recompute));
    $('btn-review').onclick = () => {
      if (!S.result) { alert('请先分析图片'); return; }
      const v = $('review-count').value === '' ? null : Math.max(0, Math.floor(Number($('review-count').value)));
      S.reviewed = v;
      $('review-note').textContent = v === null ? '未经人工复核前，所有数值仅为提示，不作为处置依据。'
        : '已由人工复核确认 ' + v + ' 人（系统提示 ' + S.result.count + ' 人）；复核值用于预警与趋势展示，系统仍不自动定性、不自动处置。';
      recompute();
    };
    $('file').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const fr = new FileReader();
      fr.onload = () => { setImage(fr.result, f.name); analyze(false); };
      fr.readAsDataURL(f);
    };
    window.addEventListener('resize', () => { draw(); if (S.result) drawTrend(); });
    $('stage-img').addEventListener('load', () => { draw(); });
    const shot = Number(new URLSearchParams(location.search).get('shot') || 0);
    if (shot >= 2 && shot <= 5) setTimeout(() => playShot(shot), 400);
  }

  // 关键截图回放：用真实界面操作切换样例 / 阈值 / 区域 / 复核，便于稳定复现 5 张截图
  function playShot(n) {
    const chips = [...document.querySelectorAll('#sample-list .chip')];
    if (n === 2 && chips[1]) chips[1].click();
    if (n === 3 && chips[2]) {
      chips[2].click();
      $('t-red').value = '0.35'; $('t-red').dispatchEvent(new Event('input'));
    }
    if (n === 4 && chips[1]) {
      chips[1].click();
      S.roi = [0.15, 0.30, 0.70, 0.62]; S.gate = [0.08, 0.78, 0.92, 0.78];
      $('roi-info').textContent = '统计区域：(0.15,0.30) 70%×62%';
      $('gate-info').textContent = '出入口线：已划定';
      $('flow').value = '2'; $('cap').value = '120';
      $('gate-list').innerHTML = '已划定出入口线；导入相邻两帧图片后，由两帧提示框中心点的跨线方向统计进出（仅提示，需人工复核）。';
      recompute();
    }
    if (n === 5 && chips[2]) {
      chips[2].click();
      $('review-count').value = '100'; $('btn-review').click();
    }
  }
  init().catch((e) => { $('trend-foot').textContent = '载入失败：' + e.message; });
})();
