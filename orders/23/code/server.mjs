// #23 江岸老街故事讲解智能体 · 服务器（零依赖 Node ≥18）
// 做什么：10 栋老建筑的问答 —— 每条史实带出处（文献 / 公告 / 政府公开资料）；问不到就固定回「暂无确切资料」；中英文都可；可朗读
// 红线：不编造史实、不戏说历史人物 —— 所有回答只出自 lib/archive.mjs 的史料库，不调在线模型生成答案
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, dbIO } from './lib/kit.mjs';
import {
  TODAY, REFUSE_ZH, REFUSE_EN, LANG_NAME, BUILDINGS, QUIZ, OFFBOOK,
  ask, runQuiz, runOffbook, auditArchive, sourceList, buildingsView, sourceKey, seed,
} from './lib/archive.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
const io = dbIO(DB_FILE, seed);

function pushLog(db, act, detail) {
  db.log = db.log || [];
  db.log.push({ at: new Date().toISOString(), by: '讲解员本人', act, detail: detail || '' });
  if (db.log.length > 200) db.log = db.log.slice(-200);
}

function state(db) {
  const asks = (db.asks || []).slice().reverse();
  const quiz = db.quizLast || null;
  const offbook = runOffbook();
  return {
    today: TODAY,
    refuse: REFUSE_ZH, refuseEn: REFUSE_EN, langs: LANG_NAME,
    buildings: buildingsView(),
    buildingTotal: BUILDINGS.length,
    factTotal: BUILDINGS.reduce((n, b) => n + b.facts.length, 0),
    sourcedTotal: BUILDINGS.reduce((n, b) => n + b.facts.filter((f) => f.source).length, 0),
    gapTotal: BUILDINGS.reduce((n, b) => n + b.facts.filter((f) => !f.source).length, 0),
    sources: sourceList(),
    audit: auditArchive(),
    quizMeta: { total: QUIZ.length, passLine: 17, offbookTotal: OFFBOOK.length },
    quiz, offbook,
    asks: asks.slice(0, 30), askTotal: asks.length,
    log: (db.log || []).slice(-10).reverse(),
  };
}

serve({
  title: '23 故事讲解', root: __dirname, port: 8787,
  load: io.load, save: io.save, seed, state,
  routes: {
    // 提问：只用本地史料库检索；查不到回「暂无确切资料」，不编
    'POST /api/ask': ({ db, body }) => {
      const q = body.q;
      if (q !== undefined && q !== null && typeof q !== 'string') return { status: 400, error: '问题只收文字。' };
      const lang = body.lang === 'en' ? 'en' : 'zh';
      const r = ask(q, lang);
      if (r.ok === false) return { status: 400, error: r.error };
      if (r.empty) return { status: 400, error: r.text };
      const rec = {
        id: 'a' + String((db.aseq = (db.aseq || 0) + 1)).padStart(3, '0'),
        q: r.q, lang, found: !!r.found, refused: !!r.refused, partial: !!r.partial,
        reason: r.reason || (r.found ? (r.refused ? 'entry_missing' : 'hit') : 'no_match'),
        buildings: [...new Set((r.items || []).map((it) => it.building))],
        facts: (r.items || []).flatMap((it) => it.facts.map((f) => f.id)),
        sourced: (r.items || []).flatMap((it) => it.facts.filter((f) => f.sourced).map((f) => f.id)).length,
        missing: (r.items || []).flatMap((it) => it.facts.filter((f) => f.missing).map((f) => f.id)).length,
        sourceTitles: [...new Set((r.sources || []).map((s) => s.title))],
        text: r.text, at: r.at, by: '讲解员本人',
      };
      db.asks = db.asks || [];
      db.asks.push(rec);
      if (db.asks.length > 200) db.asks = db.asks.slice(-200);
      return { result: r, record: rec };
    },
    // 自测 20 题 + 3 道拒答题：结果入记录
    'POST /api/quiz': ({ db }) => {
      const quiz = runQuiz();
      const offbook = runOffbook();
      db.quizLast = quiz;
      db.quizLog = db.quizLog || [];
      db.quizLog.push({ at: quiz.at, zh: quiz.score, en: quiz.scoreEn, total: quiz.total, passed: quiz.passed });
      if (db.quizLog.length > 50) db.quizLog = db.quizLog.slice(-50);
      pushLog(db, '自测 20 题', '中文 ' + quiz.score + '/' + quiz.total + ' · 英文 ' + quiz.scoreEn + '/' + quiz.total + (quiz.passed ? ' · 通过' : ' · 未过线'));
      return { quiz, offbook };
    },
    // 复制 / 导出出处清单（人读的纯文本，带「查不到写暂无确切资料」）
    'POST /api/sources-text': ({ db }) => {
      const rows = sourceList();
      const lines = ['江岸老街故事讲解智能体 · 出处清单（' + TODAY + '）', '据公开出版的地方志、文物保护公告与政府公开资料整理；篇目页码以纸本为准。', ''];
      for (const b of BUILDINGS) {
        lines.push('【' + b.name + '】' + b.area + ' · ' + b.era);
        for (const f of b.facts) {
          lines.push('  ' + f.id + ' ' + f.topic + '：' + f.text);
          lines.push('     出处：' + (f.source ? f.source.title + ' / ' + f.source.publisher + '（' + f.source.kind + '）' : '暂无确切资料'));
        }
        lines.push('');
      }
      lines.push('出处一览（' + rows.length + ' 份）：');
      for (const s of rows) lines.push('  · ' + s.title + ' / ' + s.publisher + '（' + s.kind + '）');
      const text = lines.join('\n');
      pushLog(db, '复制出处清单', rows.length + ' 份出处 · ' + BUILDINGS.length + ' 栋');
      return { text, lines: lines.length, chars: text.length };
    },
    // 换一个当前翻看的建筑（纯记录，不影响检索）
    'POST /api/focus': ({ db, body }) => {
      const b = BUILDINGS.find((x) => x.id === body.id);
      if (!b) return { status: 400, error: '没有这栋建筑。' };
      db.focus = b.id;
      return { focus: b.id };
    },
    // 按栋抽阅书目（只读返回，不入库）
    'GET /api/building': async ({ query }) => {
      const id = String(query.get('id') || '');
      const b = buildingsView().find((x) => x.id === id);
      if (!b) return { status: 404, error: '没有这栋建筑。' };
      return { status: 200, body: { ok: true, building: b } };
    },
    // 出处清单（只读）
    'GET /api/sources': () => ({ status: 200, body: { ok: true, sources: sourceList(), audit: auditArchive() } }),
  },
});

export { ask, runQuiz, runOffbook, auditArchive, sourceList, buildingsView };