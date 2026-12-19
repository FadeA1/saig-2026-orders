// 复检用：数据版本 UI 全链路（存档 → 批量改动 → 查看旧版 → 两步回滚）+ 主题切换
import { shoot } from '../../_kit/shoot.mjs';

await shoot({
  url: 'http://127.0.0.1:8787', out: new URL('../evidence/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), port: 19341, initial: [1440, 1000],
  steps: async (t) => {
    await t.ev(`document.querySelector('#btnReset').click()`); await t.sleep(200);
    await t.ev(`document.querySelector('#btnReset').click()`); await t.sleep(600);
    await t.ev(`(()=>{ document.querySelector('#verLabel').value='演示前存档'; document.querySelector('#btnVerSave').click(); return 1; })()`); await t.sleep(600);
    console.log('verTag:', await t.ev(`document.querySelector('#verTag').textContent`));
    const baseN = await t.ev(`Number(document.querySelector('#verTag').textContent.match(/最新 v(\\d+)/)[1])`);
    const rowSel = `.ver[data-n="${baseN}"]`;
    await t.ev(`document.querySelector('#btnBatch').click()`); await t.sleep(1200);
    console.log('assigned now:', await t.ev(`document.querySelector('#lede').textContent`));
    await t.ev(`document.querySelector('${rowSel} button[data-act=view]').click()`); await t.sleep(600);
    console.log('detail rows:', await t.ev(`document.querySelectorAll('.verdetail tbody tr').length`));
    console.log('detail status sample:', await t.ev(`document.querySelector('.verdetail tbody tr td:nth-child(4)').textContent`));
    await t.ev(`document.querySelector('${rowSel} button[data-act=restore]').click()`); await t.sleep(300);
    console.log('arm text:', await t.ev(`document.querySelector('${rowSel} button[data-act=restore]').textContent`));
    await t.ev(`document.querySelector('${rowSel} button[data-act=restore]').click()`); await t.sleep(800);
    console.log('after restore:', await t.ev(`document.querySelector('#lede').textContent`));
    console.log('rollback snapshot exists:', await t.ev(`[...document.querySelectorAll('.ver .vl')].some(x=>x.textContent.includes('回滚前'))`));
    // 主题循环：auto → light → dark → auto
    const seq = [];
    for (let i = 0; i < 3; i++) {
      await t.ev(`document.querySelector('#btnTheme').click()`); await t.sleep(150);
      seq.push(await t.ev(`document.querySelector('#btnTheme').textContent + '/' + document.documentElement.dataset.theme`));
    }
    console.log('theme cycle:', seq.join(' | '));
    console.log('persisted:', await t.ev(`localStorage.getItem('saig15-theme')`));
    await t.waitToastGone();
  },
});