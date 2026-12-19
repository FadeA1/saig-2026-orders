// SAIG 订单共享前端小工具（内联到 index.html 的 <script> 里）
// api / toast / esc / 格式化 / 简单的确认框与键盘可达性
export const UI = `
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Y = (n) => Number(n || 0).toFixed(2);
const PCT = (n) => Math.round(Number(n || 0) * 100) + '%';
const fmtTime = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; const p = (x) => String(x).padStart(2, '0'); return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const fmtClock = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; const p = (x) => String(x).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
let _busy = false;
async function api(method, url, body) {
  const res = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('请求失败 ' + res.status));
  return data;
}
let _tt = null;
function toast(m, bad) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = m;
  t.className = 'toast show' + (bad ? ' bad' : '');
  clearTimeout(_tt); _tt = setTimeout(() => { t.className = 'toast'; }, 3000);
}
async function act(fn) {
  if (_busy) return; _busy = true;
  try { await fn(); } catch (e) { toast(e.message || String(e), true); } finally { _busy = false; }
}
// 把动作按钮收集成统一委托：data-act="名字" data-id="..."，统一走 ACT 表
function wireActs(root, ACT) {
  (root || document).addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const fn = ACT[b.dataset.act];
    if (fn) act(() => fn(b.dataset.id, b));
  });
}
`;