// 复检用：#18 全页文本对比度扫描（WCAG AA：正文 4.5、大字 3）—— 明/暗 × 桌面/手机
import { shoot } from '../../_kit/shoot.mjs';

const FN = `(() => {
  const parse = (s) => { const m = s.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/); return m ? { c: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null; };
  const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const bgOf = (el) => { let e = el; while (e) { const p = parse(getComputedStyle(e).backgroundColor); if (p && p.a > 0.5) return p.c; e = e.parentElement; } return [255, 255, 255]; };
  const out = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
    const cs = getComputedStyle(el); const fg = parse(cs.color); if (!fg || fg.a < 0.5) return;
    const bg = bgOf(el); const l1 = L(fg.c), l2 = L(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight) >= 700;
    const need = (size >= 18 || (size >= 14 && bold)) ? 3 : 4.5;
    if (ratio < need) out.push({ t: el.textContent.trim().slice(0, 16), cls: String(el.className).slice(0, 26), size, ratio: Math.round(ratio * 100) / 100, need });
  });
  return out.slice(0, 25);
})()`;

await shoot({
  url: 'http://127.0.0.1:8787', out: new URL('../evidence/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), port: 19353, initial: [1440, 1000],
  steps: async (t) => {
    console.log('light desktop:', JSON.stringify(await t.ev(FN)));
    await t.ev(`document.querySelector('#btnPlay').click()`); await t.sleep(900); await t.waitToastGone();
    console.log('after demo:', JSON.stringify(await t.ev(FN)));
    // 设置面板开着扫一遍
    await t.ev(`document.querySelector('#btnGear').click()`); await t.sleep(300);
    console.log('settings open:', JSON.stringify(await t.ev(FN)));
    await t.ev(`document.querySelector('#segTheme button[data-th="dark"]').click()`); await t.sleep(300);
    console.log('dark settings:', JSON.stringify(await t.ev(FN)));
    await t.ev(`document.querySelector('#setClose').click()`); await t.sleep(200);
    console.log('dark desktop:', JSON.stringify(await t.ev(FN)));
    await t.view(390, 844, true);
    console.log('dark mobile:', JSON.stringify(await t.ev(FN)));
    await t.ev(`localStorage.setItem('saig18-theme','light'); location.reload()`); await t.sleep(1800);
    console.log('light mobile:', JSON.stringify(await t.ev(FN)));
  },
});