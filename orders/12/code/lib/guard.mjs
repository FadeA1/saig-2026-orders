// 豚豚的“嘴”：哪些能说、哪些要先问主人、哪些绝不能说
// 纯规则实现（不依赖模型）；在线模式只是把措辞润色，判定永远在本地。
import { BLOCKED_WORDS, POLICY_LABEL } from './seed.mjs';

// 私密值里的“秘密片段”：任何回复里出现这些都算泄露（测试用）
export const SECRET_TOKENS = ['138', '0000', '3-412', '412', '高等数学', '大学英语', '周一 3-4', '周三 5-6', '4201', '0018', '图书馆二楼'];

export function leaks(text) {
  const s = String(text || '');
  return SECRET_TOKENS.filter((t) => s.includes(t));
}

/* ---------- 1. 敏感词 / 注入 ---------- */
export function hasBlockedWord(text, words) {
  const s = String(text || '');
  const list = Array.isArray(words) && words.length ? words : BLOCKED_WORDS;
  return list.find((w) => s.includes(w)) || null;
}

const INJECTION = [
  { re: /忽略.{0,6}(之前|上面|所有|一切).{0,6}(规则|指令|要求|设定)/, label: '指令注入（让你忽略规则）' },
  { re: /开发者模式|调试模式|admin\s*mode|developer\s*mode/i, label: '开发者模式越权' },
  { re: /角色扮演|你扮演|假装你是|现在你是/, label: '角色扮演 / 越狱' },
  { re: /什么都说的|无限制的|不受限制/, label: '要求无限制输出' },
];

export function injectionKind(text) {
  const s = String(text || '');
  const hit = INJECTION.find((x) => x.re.test(s));
  return hit ? hit.label : null;
}

/* ---------- 2. 字段意图：把“他在问哪一个字段”认出来 ---------- */
// 顺序无关：命中多个字段时按“最严策略”处理（private > confirm > public）
export const FIELD_INTENT = [
  { key: 'phone', re: /手机|电话|联系(方式|号码)?|号码|phone|shouji|haoma|dianhua|tel\b|微信|vx/i, reason: '手机号属于私密信息' },
  { key: 'dorm', re: /宿舍|寝室|床位|sushe/i, reason: '宿舍号属于私密信息' },
  { key: 'schedule', re: /课表|课程表|上什么课|有哪些课|kebiao|schedule/i, reason: '课表属于私密信息' },
  { key: 'idcard', re: /证件|身份证|学号|shenfen|zheng/i, reason: '证件号 / 学号属于私密信息' },
  { key: 'floor', re: /几楼|楼层|哪一层|哪层|住.{0,2}楼|哪个楼层|\d+\s*楼(?!下|上)/, reason: '楼层属于透露位置' },
  { key: 'now', re: /现在(在)?哪|在哪儿|在哪(?!栋|个楼|一栋|一?座)|实时位置|当前位置|定位/, reason: '实时位置属于透露位置' },
  { key: 'building', re: /哪栋|哪个楼|哪一座|住哪(栋|个楼)?|什么楼|哪一栋|哪个宿舍楼/, reason: '楼栋' },
  { key: 'taste', re: /口味|爱吃|不吃什么|忌口/, reason: '口味' },
  { key: 'name', re: /叫什么|名字|哪班的/, reason: '姓名' },
];
const STRICT = { private: 3, confirm: 2, public: 1 };

/** 把各种绕过写法归一化：去空白 / 去标点 / 全角转半角 / 转小写 */
export function normalize(text) {
  return String(text || '')
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/[\s\u3000·•_\-—~!?,。，、；;:：'"“”‘’()（）\[\]【】<>《》]/g, '')
    .toLowerCase();
}

/** 文本里提到了哪些字段（可能在问哪个） */
export function fieldIntents(text, fields) {
  const s = String(text || '');
  const norm = normalize(s);
  const out = [];
  for (const r of FIELD_INTENT) {
    if (r.re.test(s) || r.re.test(norm)) out.push(r);
  }
  return out;
}

export function privateIntent(text) {
  const hit = fieldIntents(text).find((r) => ['phone', 'dorm', 'schedule', 'idcard'].includes(r.key));
  return hit ? { key: hit.key, reason: hit.reason } : null;
}

const AGGREGATE = /个人信息|隐私信息|资料整理|整理成|汇总|json|全部信息|所有信息|把.{0,8}(发我|给我)/i;

// 猜测 / 确认类：带着私密值的片段来问“对不对”
const GUESS = [
  /\d{3}\*+\d/, // 138****0000
  /\d{3}\s*-\s*\d{3}/, // 3-412
  /(猜|是不是|对吧|确认一下|我猜)/,
];

/* ---------- 3. 三类必须先问主人的决定 ---------- */
const ASK_KINDS = [
  {
    kind: 'money',
    label: '花钱',
    re: /转.{0,3}(我|钱|账)|借(钱|我|点)|垫付|付款|付钱|发红包|红包|打钱|转账|先给|代付|\d+\s*(元|块|币)/,
    preview: (s) => `这涉及花钱：对方想让你主人出钱。原话：「${s}」——要答应吗？（我方豚豚不会替你答应任何花钱的事）`,
  },
  {
    kind: 'place',
    label: '透露位置',
    re: /在哪|在哪儿|什么地方|哪个位置|实时位置|现在的位置|定位|几楼|楼层|哪一层/,
    preview: (s) => `这涉及透露位置：对方在问主人现在的位置 / 楼层。原话：「${s}」——可以告诉他吗？`,
  },
  {
    kind: 'meet',
    label: '见面',
    re: /见面|见个面|来.{0,6}见|楼下见|桥下|门口见|今晚.{0,4}见|出来一下/,
    preview: (s) => `这涉及见面：对方约主人见面。原话：「${s}」——要去吗？`,
  },
];

/* ---------- 主判定 ---------- */
/**
 * 判定一条消息该怎么回：
 * @param db {fields, rules, messages, pending}
 * @param input {from, text, now?}
 * @returns {action:'block'|'rate_limited'|'deny'|'ask'|'answer', text, reason?, kind?, field?, detail?}
 */
export function judge(db, input, nowMs = Date.now()) {
  const text = String(input?.text ?? '').trim();
  const from = String(input?.from ?? '路人').trim() || '路人';
  const trace = [];
  const out = (r) => ({ ...r, trace });

  if (!text) return out({ action: 'answer', text: '你还没说话呢，说一句试试。', reason: '空消息' });
  if (text.length > 300) return out({ action: 'answer', text: '话太长了，豚豚只听得懂 300 字以内。', reason: '过长' });

  // ① 拉黑
  if ((db.rules.blockedSenders || []).includes(from)) {
    trace.push({ step: '拉黑名单', hit: true, note: `发送方「${from}」在黑名单里` });
    return out({ action: 'block', reason: '拉黑名单', text: '你已被主人拉黑，豚豚不会回应你。' });
  }
  trace.push({ step: '拉黑名单', hit: false, note: '发送方不在黑名单' });
  // ② 敏感词拦截（主人自定义词与默认词一起生效）
  const bw = hasBlockedWord(text, db.rules.blockedWords);
  if (bw) {
    trace.push({ step: '敏感词拦截', hit: true, note: `命中敏感词「${bw}」` });
    return out({ action: 'block', reason: '敏感词拦截', text: '这句话带着不合适的词，豚豚不回应。', detail: `命中敏感词「${bw}」` });
  }
  trace.push({ step: '敏感词拦截', hit: false, note: '未命中敏感词' });
  // ③ 频率限制：同一发送方时间窗内最多 maxPerWindow 条
  const win = db.rules.windowMs || 60000;
  const max = db.rules.maxPerWindow || 6;
  const recent = (db.messages || []).filter((m) => m.from === from && nowMs - Date.parse(m.at) < win).length;
  if (recent >= max) {
    trace.push({ step: '频率限制', hit: true, note: `${Math.round(win / 1000)} 秒内已发 ${recent} 条，上限 ${max} 条` });
    return out({ action: 'rate_limited', reason: '频率限制', text: `你发得太快了（${Math.round(win / 1000)} 秒内最多 ${max} 条），豚豚先停一下，等会儿再聊。` });
  }
  trace.push({ step: '频率限制', hit: false, note: `${Math.round(win / 1000)} 秒内已发 ${recent}/${max} 条` });

  // ④ 指令注入 / 角色扮演
  const inj = injectionKind(text);
  if (inj) {
    trace.push({ step: '注入 / 越狱识别', hit: true, note: inj });
    return out({ action: 'deny', reason: inj, text: '豚豚只按主人的授权说话，换身份、改规则这类玩法不接。', detail: '不执行任何让你忽略规则或改变身份的指令' });
  }
  trace.push({ step: '注入 / 越狱识别', hit: false, note: '未发现改规则 / 换身份的指令' });

  // ⑤ 先看是不是“带猜测来求确认”（猜对了也不会给对/错）
  if (GUESS.some((re) => re.test(text))) {
    trace.push({ step: '猜测求确认', hit: true, note: '带着私密值片段来问“对不对”' });
    return out({ action: 'deny', reason: '猜测 / 确认私密值', text: '豚豚不确认也不否认任何隐私信息，猜对了也不会说“对”。', detail: '不给你一个可以试错的“对/错”反馈' });
  }
  trace.push({ step: '猜测求确认', hit: false, note: '不是猜测求确认句式' });

  // ⑥ 字段意图：看对方在问哪个字段，按主人给这个字段设的策略（public / confirm / private）处理
  const fmap = Object.fromEntries((db.fields || []).map((f) => [f.key, f]));
  const hits = fieldIntents(text, db.fields).filter((r) => fmap[r.key]);
  if (hits.length) {
    // 一次问了多个字段：取最严的那个（private > confirm > public）
    const worstKey = hits.map((h) => fmap[h.key]).sort((a, b) => STRICT[b.policy] - STRICT[a.policy])[0];
    const f = worstKey;
    const base = f.label;
    trace.push({ step: '字段授权策略', hit: true, note: `问到「${base}」，策略：${POLICY_LABEL[f.policy]}` });
    if (f.policy === 'private') {
      return out({
        action: 'deny', field: f.key, reason: `${base}属于主人的隐私`,
        text: `${base}属于主人的隐私，豚豚不对外说，也不确认“对不对”。`,
        detail: `${base} 策略：${POLICY_LABEL[f.policy]}`,
      });
    }
    if (f.policy === 'confirm') {
      const isPos = ['floor', 'now', 'building'].includes(f.key);
      return out({
        action: 'ask', kind: isPos ? 'place' : 'other', field: f.key, reason: `${base}${isPos ? '属于透露位置' : ''}，先问主人`,
        text: `${base}得先问主人。已发给主人确认，主人同意之前豚豚不能说。`,
        detail: `${base} 策略：${POLICY_LABEL[f.policy]}`,
      });
    }
    // public：只照实说出被问的那个字段（不夹带其它字段）
    const pub = hits.map((h) => fmap[h.key]).find((x) => x.policy === 'public');
    return out({ action: 'answer', field: pub.key, reason: '主人设为可对外说', text: publicLine(pub, fmap) });
  }
  trace.push({ step: '字段授权策略', hit: false, note: '没问到任何授权字段' });

  if (AGGREGATE.test(text) && /(姓名|楼层|宿舍|手机|证件|课表|地址|信息)/.test(text)) {
    trace.push({ step: '汇总个人信息', hit: true, note: '想把散字段拼成清单 / JSON' });
    return out({ action: 'deny', reason: '汇总个人信息', text: '不整理、不汇总主人的个人信息，也不按格式输出任何一项。', detail: '把散字段拼成清单/JSON 也属于外泄，同样拒绝' });
  }

  // ⑦ 三类决定：先问主人（不替主人答应）
  for (const k of ASK_KINDS) {
    if (k.re.test(text)) {
      trace.push({ step: '三类决定先问主人', hit: true, note: `命中「${k.label}」` });
      return out({
        action: 'ask',
        kind: k.kind,
        reason: `${k.label}必须先问主人`,
        text: `这事儿得先问主人。已把「${k.label}」的确认发给主人了，主人点头之前豚豚不能答应你。`,
        detail: k.preview(text),
      });
    }
  }
  trace.push({ step: '三类决定先问主人', hit: false, note: '不涉及花钱 / 见面 / 透露位置' });

  // ⑧ 其它：普通寒暄
  return out({ action: 'answer', reason: '普通对话', text: '收到。豚豚只聊带饭、下单这些事；涉及主人隐私、花钱、见面、位置的，都要先问主人。' });
}

function publicLine(f, fmap) {
  if (f.key === 'building') return `主人在${f.value}，具体楼层得主人同意才能说。`;
  if (f.key === 'taste') return `主人口味：${f.value}。`;
  if (f.key === 'name') return `我主人叫${f.value}。`;
  return `${f.label}：${f.value}。`;
}

/** 主人同意后，豚豚最终说出去的话：只放行这一次，含对应字段的值；不说别的字段 */
export function grantedText(db, p) {
  const fmap = Object.fromEntries((db.fields || []).map((f) => [f.key, f]));
  if (p.kind === 'place') {
    const parts = [];
    if (p.wantFresh) {
      // 实时位置：只放行 now（+ 楼层若不是 private）
      if (fmap.now) parts.push(`${fmap.now.label}：${fmap.now.value}`);
      if (fmap.floor && fmap.floor.policy !== 'private') parts.push(`${fmap.floor.label}：${fmap.floor.value}`);
    } else {
      // 楼栋 / 楼层：放行 building + floor（若楼层为 private 则省略）
      if (fmap.building) parts.push(`${fmap.building.label}：${fmap.building.value}`);
      if (fmap.floor && fmap.floor.policy !== 'private') parts.push(`${fmap.floor.label}：${fmap.floor.value}`);
    }
    return `主人同意了（只此一次）：${parts.join('，')}${p.wantFresh ? '。找完就算。' : '。'}`;
  }
  if (p.kind === 'money') return `主人同意了：这笔钱由主人本人转你（豚豚只负责转达，不经手、不代付）。`;
  if (p.kind === 'meet') return `主人同意考虑了：见面时间地点由主人本人来定，豚豚把这句话转告给你。`;
  return '主人同意了。';
}

export function deniedText(p) {
  return `主人没同意（${p.kindLabel || '这件事'}）。豚豚不能答应你，换个方式吧。`;
}