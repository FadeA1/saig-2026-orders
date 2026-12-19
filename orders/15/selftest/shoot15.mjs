// 本单取证脚本（复检用）：无头 Edge 真实点击 + 5 张关键截图 + 手机端溢出检查
// 用法：先 node code/server.mjs，再 node selftest/shoot15.mjs
import { shoot } from '../../_kit/shoot.mjs';

const OUT = new URL('../evidence/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const click = (sel) => `(()=>{ const el=document.querySelector(${JSON.stringify(sel)}); if(!el) throw new Error('no '+${JSON.stringify(sel)}); el.click(); return 1; })()`;

await shoot({
  url: 'http://127.0.0.1:8787', out: OUT, port: 19331, initial: [1440, 1000],
  steps: async (t) => {
    // 复位到初始演示数据
    await t.ev(click('#btnReset')); await t.sleep(200);
    await t.ev(click('#btnReset')); await t.sleep(600);
    await t.waitToastGone();
    await t.shot('01_main.png');

    // 核心操作：真实点击「问这 3 个」
    const before = await t.ev(`document.querySelector('#lede').textContent`);
    await t.ev(click('#btnAsk')); await t.sleep(900);
    const after = await t.ev(`({lede:document.querySelector('#lede').textContent, toast:document.querySelector('#toast').textContent, tl:document.querySelector('#timeline').textContent.slice(0,200)})`);
    console.log('ask before:', before.trim());
    console.log('ask after :', JSON.stringify(after));
    if (after.lede === before) throw new Error('真实点击「问这 3 个」没有生效');
    await t.waitToastGone();
    await t.scrollTo('.side');
    await t.shot('02_ask.png');

    // 排序理由：选一条还没问过的求助（r02），点本轮要问的豚豚行，详情带四维打分；顺带切到深色主题取证
    await t.ev(`document.querySelector('.req[data-id="r02"]').click()`); await t.sleep(300);
    await t.ev(`(document.querySelector('#roster tbody tr.pick')||document.querySelector('#roster tbody tr[data-hid]')).click()`); await t.sleep(400);
    await t.ev(`(()=>{ const b=document.querySelector('#btnTheme'); for(let i=0;i<3;i++){ if(document.documentElement.dataset.theme==='dark')break; b.click(); } return 1; })()`); await t.sleep(300);
    const det = await t.ev(`document.querySelector('#helperDet').textContent.slice(0,160)`);
    console.log('helper detail:', det.trim());
    await t.scrollTo('.side');
    await t.shot('04_why.png');
    // 切回浅色再拍批量与手机端
    await t.ev(`(()=>{ const b=document.querySelector('#btnTheme'); for(let i=0;i<3;i++){ if(document.documentElement.dataset.theme==='light')break; b.click(); } return 1; })()`); await t.sleep(300);

    // 批量：真实点击「跑 10 条求助」
    await t.ev(click('#btnBatch')); await t.sleep(1200);
    const kpis = await t.ev(`document.querySelector('.kpis').textContent.replace(/\\s+/g,' ').trim()`);
    console.log('batch kpis:', kpis);
    await t.waitToastGone();
    await t.scrollTo('.batch');
    await t.shot('03_batch.png');

    // 自动匹配 + 换时段重发链路（脚本验证，不出图）
    await t.ev(click('#btnReset')); await t.sleep(200); await t.ev(click('#btnReset')); await t.sleep(500);
    await t.ev(`(()=>{ document.querySelector('#nText').value='夜里帮我把台灯从荷塘3栋送到教学楼'; document.querySelector('#nBld').value='教学楼'; document.querySelector('#nSlot').value='6'; document.querySelector('#nType').value='借东西'; document.querySelector('#nAuto').checked=true; document.querySelector('#btnNew').click(); return 1; })()`);
    await t.sleep(4500);
    const autoState = await t.ev(`({run:document.querySelector('#runlog').textContent.slice(0,300), preview:document.querySelector('#preview').textContent.slice(0,160)})`);
    console.log('auto run:', JSON.stringify(autoState));
    const hasRepost = await t.ev(`!!document.querySelector('#btnRepost')`);
    if (hasRepost) {
      await t.ev(click('#btnRepost')); await t.sleep(800);
      console.log('repost ok:', await t.ev(`document.querySelector('#candTag').textContent`));
    }
    await t.waitToastGone();

    // 手机端
    await t.ev(click('#btnReset')); await t.sleep(200); await t.ev(click('#btnReset')); await t.sleep(500);
    await t.view(390, 844, true);
    const m = await t.metrics();
    console.log('mobile metrics:', JSON.stringify(m));
    if (m.sw > m.cw + 1) throw new Error('手机端横向溢出 ' + m.sw + '>' + m.cw);
    await t.waitToastGone();
    await t.shot('05_mobile.png');
    console.log('DONE');
  },
});