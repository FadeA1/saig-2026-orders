const PAIN_RE = /(每天|每周|每月|凌晨|手动|手工|excel|老是|总是|麻烦|救火|漏|重复|耗时|加班|不愿意|说不清|靠人|对不上|失控|占用|卡在|头疼|容易错|出错|难用|没人愿意|拍脑袋|凭经验|散落|找不到)/i;
const GOAL_RE = /(小时|分钟|%|％|[一二三四五六七八九十两\d]\s*成|倍|(?<!每)天|(?<!每)次|元|万|缩短|减少|增加|提升|节省|多休息|准确率|效率|提前|别再)/;
const DATA_RE = /(excel|xlsx|表格|微信|纸质|单据|系统|账本|照片|小票|台账|发票|工单|合同|bom|清单|日报|月报)/gi;
const ROLE_RE = /(老板|老师|教师|校长|财务|会计|主管|经理|店长|店员|采购|仓管|项目经理|运营|领导|院长|销售|甲方)/g;

function round1(n) {
  return Math.round(n * 10) / 10;
}

export function analyzeRequirement(raw = '') {
  const text = String(raw || '').trim();
  const sentences = text
    .split(/[。；;！!？?\n\r]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);
  const uniq = (arr) => [...new Set(arr)];

  const pains = uniq(sentences.filter((s) => PAIN_RE.test(s))).slice(0, 6);
  const goals = uniq(sentences.filter((s) => GOAL_RE.test(s))).slice(0, 6);
  const dataHints = uniq((text.match(DATA_RE) || []).map((m) => m.toLowerCase())).slice(0, 6);
  const roles = uniq(text.match(ROLE_RE) || []).slice(0, 6);

  const painSignals = distinctMatches(text, PAIN_RE);
  const goalSignals = distinctMatches(text, GOAL_RE);
  let clarity = 0;
  clarity += Math.min(4, goalSignals);
  clarity += Math.min(3, painSignals);
  clarity += text.length >= 40 ? 3 : text.length >= 20 ? 1 : 0;

  return { sentenceCount: sentences.length, pains, goals, dataHints, roles, clarity: Math.min(10, clarity) };
}

function distinctMatches(text, re) {
  const global = new RegExp(re.source, `${re.flags.replace(/g/g, '')}g`);
  return new Set((text.match(global) || []).map((m) => m.toLowerCase())).size;
}

function amountScore(roi) {
  if (roi >= 3000) return 40;
  if (roi >= 1500) return 30 + ((roi - 1500) / 1500) * 10;
  if (roi >= 800) return 18 + ((roi - 800) / 700) * 12;
  if (roi >= 300) return 8 + ((roi - 300) / 500) * 10;
  return Math.max(0, (roi / 300) * 8);
}

export function scoreOrder({ amount = 0, hours = 4, raw = '', plugin = null, pluginScore = 0 } = {}) {
  const safeAmount = Math.max(0, Number(amount) || 0);
  const safeHours = Math.max(0.5, Number(hours) || 4);
  const roi = safeAmount / safeHours;
  const analysis = analyzeRequirement(raw);

  const aScore = round1(amountScore(roi));
  const isGeneric = !plugin || plugin.id === 'generic';
  const mScore = isGeneric ? 8 : Math.min(30, Math.max(0, pluginScore) * 10);
  const dScore = plugin && plugin.evals.length && plugin.demoScript.length ? 20 : plugin && (plugin.evals.length || plugin.demoScript.length) ? 12 : 6;
  const cScore = analysis.clarity;
  const total = Math.round(aScore + mScore + dScore + cScore);

  let verdict;
  let tone;
  if (total >= 70) {
    verdict = '优先接';
    tone = 'go';
  } else if (total >= 50) {
    verdict = '可接，先问清再动手';
    tone = 'warn';
  } else {
    verdict = '谨慎：先砍范围或谈工时';
    tone = 'stop';
  }

  const reasons = [
    `单价约 ${Math.round(roi)} 元/小时（报价 ¥${safeAmount} / 预计 ${safeHours}h）`,
    isGeneric
      ? '未命中行业插件，按通用流程交付；可在左上角切换场景包'
      : `命中场景包「${plugin.name}」（${pluginScore} 个关键词）`,
    `需求清晰度 ${cScore}/10${analysis.goals.length ? '' : '：甲方原话里没有量化目标，先追问'}`
  ];
  if (isGeneric) reasons.push('通用包的验收标准靠现场追问补齐，别直接开做');

  return {
    total,
    verdict,
    tone,
    roi: Math.round(roi),
    breakdown: [
      { key: 'amount', label: '金额 / 工时', score: aScore, max: 40 },
      { key: 'match', label: '场景匹配', score: mScore, max: 30 },
      { key: 'demo', label: '可演示性', score: dScore, max: 20 },
      { key: 'clarity', label: '需求清晰度', score: cScore, max: 10 }
    ],
    reasons
  };
}

export function buildTimeBox(hours = 4) {
  const total = Math.max(0.5, Number(hours) || 4);
  const defs = [
    ['追问定界', 0.1],
    ['搭骨架', 0.25],
    ['打通主流程', 0.35],
    ['演示与自测', 0.2],
    ['验收交付', 0.1]
  ];
  let acc = 0;
  let prev = 0;
  return defs.map(([name, pct], i) => {
    acc += pct;
    const upto = i === defs.length - 1 ? total : Math.round(total * acc * 4) / 4;
    const h = Math.max(0, Math.round((upto - prev) * 100) / 100);
    prev = upto;
    return { name, pct: Math.round(pct * 100), hours: h };
  });
}
