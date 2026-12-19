// 复检用：#18 优化棒取证 —— 无头 Edge 真实点击 + 关键截图 + 手机端溢出检查
// 用法：先 node code/server.mjs，再 node selftest/shoot18.mjs
import { shoot } from '../../_kit/shoot.mjs';

const OUT = new URL('../evidence/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const click = (sel) => `(()=>{ const el=document.querySelector(${JSON.stringify(sel)}); if(!el) throw new Error('no '+${JSON.stringify(sel)}); el.click(); return 1; })()`;

await shoot({
  url: 'http://127.0.0.1:8787', out: OUT, port: 19351, initial: [1440, 1000],
  steps: async (t) => {
    await t.ev(`fetch('/api/reset',{method:'POST'}).then(r=>r.json())`); await t.sleep(400);
    await t.ev(`location.reload()`); await t.sleep(1800);
    await t.shot('01_main.png');

    // 真实打字 → 实时预览高亮 → 回车记账 → 金额飞入 + 新行「已记」章
    await t.ev(`(()=>{ const i=document.querySelector('#sayIn'); i.value='卖了十碗炸酱面，收了220块'; i.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
    await t.sleep(700);
    console.log('preview:', await t.ev(`document.querySelector('#parsed').textContent.slice(0,90)`));
    const before = await t.ev(`document.querySelector('#frameBig').textContent`);
    await t.ev(`document.querySelector('#sayIn').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`);
    await t.sleep(300);
    console.log('fly exists:', await t.ev(`!!document.querySelector('.fly')`));
    await t.sleep(800);
    const after = await t.ev(`document.querySelector('#frameBig').textContent`);
    console.log('net before/after:', before, '→', after);
    if (before === after) throw new Error('记账后主帧净额没变');
    console.log('stamp:', await t.ev(`!!document.querySelector('.stamp')`));
    console.log('undo btn:', await t.ev(`!!document.querySelector('#btnUndo')`));
    await t.shot('02_ledger.png');
    // 撤销这一笔
    await t.ev(click('#btnUndo')); await t.sleep(600);
    console.log('after undo:', await t.ev(`document.querySelector('#frameBig').textContent`));
    await t.waitToastGone();

    // 播放头滑动：点 12-13 那天
    await t.ev(`document.querySelector('.bars button[data-d="2026-12-13"]').click()`); await t.sleep(200);
    console.log('playhead moving:', await t.ev(`document.querySelector('.playhead').style.left`));
    await t.sleep(700);
    console.log('pick:', await t.ev(`document.querySelector('#pickTxt').textContent`));
    console.log('day rows:', await t.ev(`document.querySelectorAll('#dayList .lrow').length`));
    await t.scrollTo('.strip');
    await t.shot('03_strip.png');
    // 回到今天
    await t.ev(`document.querySelector('.bars button[data-d="2026-12-19"]').click()`); await t.sleep(800);

    // 备料：天气改晴 30℃ 重算 → 理由变热天；经营建议卡在旁边
    await t.ev(`(()=>{ document.querySelector('#wxText').value='晴'; document.querySelector('#wxTemp').value=30; document.querySelector('#wxRain').checked=false; document.querySelector('#btnWx').click(); return 1; })()`);
    await t.sleep(800);
    console.log('advice hot:', await t.ev(`document.querySelector('#advList li .why').textContent.includes('热天')`));
    console.log('biz items:', await t.ev(`document.querySelectorAll('#bizList li').length`));
    await t.scrollTo('.adv');
    await t.shot('04_advice.png');
    await t.waitToastGone();

    // 10 句回放
    await t.ev(click('#btnPlay')); await t.sleep(900);
    console.log('demo:', await t.ev(`document.querySelector('#demoCnt').textContent`));
    await t.scrollTo('.demo');
    await t.shot('05_demo10.png');
    await t.waitToastGone();

    // 设置小齿轮：打开 → 切深色 → 截图 → 动效开关 → 关
    await t.ev(`window.scrollTo(0,0)`); await t.sleep(300);
    await t.ev(click('#btnGear')); await t.sleep(300);
    console.log('panel open:', await t.ev(`document.querySelector('#setPanel').classList.contains('show')`));
    await t.ev(`document.querySelector('#segTheme button[data-th="dark"]').click()`); await t.sleep(300);
    console.log('theme:', await t.ev(`document.documentElement.dataset.theme + '/' + localStorage.getItem('saig18-theme')`));
    await t.shot('07_settings_dark.png');
    await t.ev(click('#swMotion')); await t.sleep(150);
    console.log('motion off:', await t.ev(`document.documentElement.dataset.motion`));
    await t.ev(click('#swMotion')); await t.sleep(150);
    // 在线解析开关：无 Key 应提示不可开
    await t.ev(click('#swOnline')); await t.sleep(300);
    console.log('online guard toast:', await t.ev(`document.querySelector('#toast').textContent.slice(0,40)`));
    await t.ev(`document.querySelector('#segTheme button[data-th="light"]').click()`); await t.sleep(200);
    await t.ev(click('#setClose')); await t.sleep(200);
    await t.waitToastGone();

    // 收工一键结账
    await t.ev(click('#btnClose')); await t.sleep(600);
    console.log('close toast:', await t.ev(`document.querySelector('#toast').textContent.slice(0,60)`));
    await t.waitToastGone();

    // 手机端
    await t.view(390, 844, true);
    const m = await t.metrics();
    console.log('mobile metrics:', JSON.stringify(m));
    if (m.sw > m.cw + 1) throw new Error('手机端横向溢出 ' + m.sw + '>' + m.cw);
    await t.shot('06_mobile.png');
    await t.scrollTo('.adv');
    await t.shot('06b_mobile_scroll.png');
    // 复位演示数据
    await t.ev(`fetch('/api/reset',{method:'POST'}).then(r=>r.json())`); await t.sleep(300);
    console.log('DONE');
  },
});