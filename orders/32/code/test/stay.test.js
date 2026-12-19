import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadPlugins, pickPlugin, getPlugin } from "../server/engine/plugins.js";
import { createStayHandler } from "../server/stay-api.js";
import { checkAiFlavor } from "../server/engine/style.js";
import { KB, SOURCES, CATEGORIES, INTRO, UNKNOWN_REPLY, NOT_IN_SCOPE, SMALL_TALK } from "../public/orders/32/kb.js";
import {
  answerQuery,
  buildHandoffTicket,
  appendTicketMessage,
  formatTicketText,
  findBest,
  detectLang,
  detectSmallTalk,
  normalizeText,
  checkAiReply
} from "../public/orders/32/desk.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = path.join(ROOT, "public", "orders", "32");

const plugins = loadPlugins();

test("新行业场景 stay：已加载、能命中、generic 仍在最后兜底", () => {
  const stay = getPlugin("stay", plugins);
  assert.equal(stay.id, "stay");
  assert.ok(stay.criteria.length >= 4);
  assert.equal(plugins[plugins.length - 1].id, "generic");
  const hit = pickPlugin(
    "外宾和选手住巴公房子，想知道入住、早餐、周边和这栋楼的历史，要中英文住客问答、史实标出处，需要人工时一键转前台。",
    plugins
  );
  assert.equal(hit.plugin.id, "stay");
  assert.ok(hit.score >= 6);
});

test("知识库结构：55 组中英问答、分组齐全、字段完整、编号唯一", () => {
  assert.ok(KB.length >= 20, `KB=${KB.length}`);
  assert.equal(new Set(KB.map((e) => e.id)).size, KB.length);
  const catIds = new Set(CATEGORIES.map((c) => c.id));
  const counts = {};
  for (const e of KB) {
    assert.ok(catIds.has(e.cat), `${e.id} cat`);
    counts[e.cat] = (counts[e.cat] || 0) + 1;
    assert.ok(e.q.zh && e.q.en && e.a.zh && e.a.en, `${e.id} bilingual`);
    assert.ok(e.a.zh.length >= 20 && e.a.en.length >= 40, `${e.id} answer length`);
    assert.ok(Array.isArray(e.kw) && e.kw.length >= 3, `${e.id} keywords`);
    assert.ok(Array.isArray(e.src), `${e.id} src array`);
    assert.ok(e.notice || e.src.length > 0, `${e.id} must be marked notice or sourced`);
  }
  assert.deepEqual(Object.keys(counts).sort(), ["arrival", "breakfast", "checkin", "facility", "history", "nearby", "transport"]);
  for (const k of Object.keys(counts)) assert.ok(counts[k] >= 3, `${k} count`);
});

test("出处：每个 [S#] 都有标题、发布方、日期与链接，历史题全部带出处", () => {
  const ids = new Set(SOURCES.map((s) => s.id));
  assert.equal(ids.size, SOURCES.length);
  for (const s of SOURCES) {
    assert.ok(s.titleZh && s.titleEn && s.publisher && s.date && s.url, s.id);
    assert.match(s.url, /^https?:\/\//);
  }
  const history = KB.filter((e) => e.cat === "history");
  assert.ok(history.length >= 6);
  for (const e of history) {
    assert.ok(e.src.length >= 1, `${e.id} missing source`);
    for (const sid of e.src) assert.ok(ids.has(sid), `${e.id} bad source ${sid}`);
  }
  for (const e of KB) {
    for (const sid of e.src) assert.ok(ids.has(sid), `${e.id} bad source ${sid}`);
  }
});

test("匹配：每条问答的原文都能命中自己（中英文），20+ 组自然提问命中 ≥17", () => {
  for (const e of KB) {
    for (const lang of ["zh", "en"]) {
      const hit = findBest(e.q[lang]);
      assert.ok(hit, `${e.id} ${lang} no hit`);
      assert.equal(hit.entry.id, e.id, `${e.id} ${lang} -> ${hit.entry.id}`);
    }
  }

  const zhCases = [
    ["几点可以入住？几点退房？", "ci-time"],
    ["没带身份证能入住吗", "ci-id"],
    ["可以提前入住吗", "ci-early"],
    ["房卡丢了怎么办", "ci-key"],
    ["带小孩能加床吗", "ci-kids"],
    ["可以用信用卡付押金吗", "ci-pay"],
    ["早餐几点在哪里吃", "bf-time"],
    ["早餐含在房费里吗", "bf-included"],
    ["有素食吗", "bf-diet"],
    ["附近哪里吃早餐", "bf-nearby"],
    ["wifi密码是多少", "fac-wifi"],
    ["有健身房吗", "fac-gym"],
    ["可以寄存行李吗", "fac-luggage"],
    ["有洗衣服务吗", "fac-laundry"],
    ["有停车位吗", "fac-parking"],
    ["房间可以抽烟吗", "fac-smoking"],
    ["可以带宠物吗", "fac-pet"],
    ["有轮椅通道吗", "fac-access"],
    ["房间有多大，有露台吗", "fac-room"],
    ["万里茶道展览馆怎么参观", "fac-exhibition"],
    ["附近有什么好逛的", "nb-see"],
    ["黎黄陂路有什么特别", "nb-road"],
    ["八七会议会址在哪里", "nb-memorial"],
    ["晚上去哪里走走", "nb-evening"],
    ["酒店里有酒吧吗", "nb-bar"],
    ["附近哪里买纪念品", "nb-souvenir"],
    ["离地铁站多远", "tr-metro"],
    ["从汉口火车站怎么到酒店", "tr-arrive"],
    ["打车方便吗", "tr-taxi"],
    ["巴公房子是谁建的", "hi-who"],
    ["为什么叫巴公房子", "hi-name"],
    ["这栋楼是什么风格", "hi-arch"],
    ["以前是做什么的", "hi-usage"],
    ["和万里茶道有什么关系", "hi-tea"],
    ["修缮做了什么", "hi-restore"],
    ["是文物保护单位吗", "hi-heritage"],
    ["酒店什么时候开业", "hi-hotel"],
    ["楼里现在有什么可以看", "hi-inside"],
    ["这栋楼有多大几层", "hi-size"]
  ];
  let zhMatched = 0;
  for (const [q, expected] of zhCases) {
    const res = answerQuery(q, "zh");
    assert.equal(res.matched, true, `zh no match: ${q}`);
    assert.equal(res.entry.id, expected, `zh ${q} -> ${res.entry.id}, wanted ${expected}`);
    assert.ok(res.text.length > 10);
    zhMatched += 1;
  }
  assert.ok(zhMatched >= 17);

  const enCases = [
    ["What time can I check in?", "ci-time"],
    ["I don't have my passport with me, can I still check in?", "ci-id"],
    ["Can I check in early or check out late?", "ci-early"],
    ["How do I use the key card?", "ci-key"],
    ["Can I stay with my children?", "ci-kids"],
    ["Is there a deposit?", "ci-pay"],
    ["What time is breakfast?", "bf-time"],
    ["Is breakfast included in my room rate?", "bf-included"],
    ["Do you have gluten-free options?", "bf-diet"],
    ["Where can I get local snacks nearby?", "bf-nearby"],
    ["What's the Wi-Fi password?", "fac-wifi"],
    ["Is there a gym?", "fac-gym"],
    ["Can you store my luggage?", "fac-luggage"],
    ["Do you offer laundry service?", "fac-laundry"],
    ["Is there parking?", "fac-parking"],
    ["Can I smoke in the room?", "fac-smoking"],
    ["Are pets allowed?", "fac-pet"],
    ["Is the hotel wheelchair accessible?", "fac-access"],
    ["How big are the rooms?", "fac-room"],
    ["How do I visit the Wanli Tea Road exhibition?", "fac-exhibition"],
    ["What's worth seeing nearby?", "nb-see"],
    ["What's special about Lihuangpi Road?", "nb-road"],
    ["Where is the August 7th Conference Memorial?", "nb-memorial"],
    ["Where can I go for a walk in the evening?", "nb-evening"],
    ["Is there a restaurant or bar in the hotel?", "nb-bar"],
    ["Where can I buy souvenirs?", "nb-souvenir"],
    ["How far is the nearest metro station?", "tr-metro"],
    ["How do I get here from the airport?", "tr-arrive"],
    ["Is it easy to get a taxi?", "tr-taxi"],
    ["Who built Bagong House?", "hi-who"],
    ["Why is it called Bagong House?", "hi-name"],
    ["What style is the building?", "hi-arch"],
    ["What was the building used for?", "hi-usage"],
    ["What is the connection to the Wanli Tea Road?", "hi-tea"],
    ["What did the restoration involve?", "hi-restore"],
    ["Is Bagong House a protected heritage site?", "hi-heritage"],
    ["When did the hotel open?", "hi-hotel"],
    ["What is there to see inside today?", "hi-inside"],
    ["How big is the building?", "hi-size"]
  ];
  let enMatched = 0;
  for (const [q, expected] of enCases) {
    const res = answerQuery(q, "en");
    assert.equal(res.matched, true, `en no match: ${q}`);
    assert.equal(res.entry.id, expected, `en ${q} -> ${res.entry.id}, wanted ${expected}`);
    enMatched += 1;
  }
  assert.ok(enMatched >= 17);
});

test("评委追问高频题：地址、未成年、发票、外卖、药店等新增 15 组中英命中", () => {
  assert.ok(KB.length >= 54, `KB=${KB.length}`);
  const cases = [
    ["详细地址是什么", "ar-address"], ["酒店地址在哪", "ar-address"], ["导航搜什么", "ar-address"], ["具体位置在哪条路", "ar-address"],
    ["未成年能不能入住", "ci-minor"], ["未满18岁可以住吗", "ci-minor"], ["17岁能自己入住吗", "ci-minor"],
    ["可以开发票吗", "ci-invoice"], ["想多住一晚", "ci-extend"], ["可以点外卖吗", "bf-delivery"], ["外卖送到哪里", "bf-delivery"],
    ["空调怎么用", "fac-ac"], ["热水不热", "fac-ac"], ["有转换插头吗", "fac-adapter"], ["有牙刷吗", "fac-amenity"], ["拖鞋提供吗", "fac-amenity"],
    ["有保险箱吗", "fac-safe"], ["隔音怎么样", "fac-noise"], ["会不会吵", "fac-noise"],
    ["附近有药店吗", "nb-pharmacy"], ["有便利店吗", "nb-pharmacy"], ["哪里能取钱", "nb-atm"], ["能换外币吗", "nb-atm"],
    ["前台电话多少", "ar-phone"], ["怎么联系酒店", "ar-phone"], ["有微信吗", "ar-wechat"], ["快递能寄到酒店吗", "ar-express"], ["突发疾病怎么办", "ar-emergency"],
    ["What is the address", "ar-address"], ["where is the hotel", "ar-address"], ["full address please", "ar-address"], ["what is the location", "ar-address"],
    ["can a minor check in", "ci-minor"], ["under 18", "ci-minor"], ["I am 17 years old", "ci-minor"],
    ["can I get an invoice", "ci-invoice"], ["extend my stay", "ci-extend"], ["food delivery", "bf-delivery"],
    ["air conditioning", "fac-ac"], ["hot water", "fac-ac"], ["plug adapter", "fac-adapter"], ["do you have toothbrushes", "fac-amenity"],
    ["is there a safe", "fac-safe"], ["is it noisy", "fac-noise"], ["pharmacy nearby", "nb-pharmacy"], ["convenience store", "nb-pharmacy"],
    ["where is an ATM", "nb-atm"], ["currency exchange", "nb-atm"], ["phone number", "ar-phone"], ["how to contact the hotel", "ar-phone"],
    ["do you have wechat", "ar-wechat"], ["parcel delivery", "ar-express"], ["emergency", "ar-emergency"], ["I feel ill", "ar-emergency"]
  ];
  for (const [q, id] of cases) {
    const res = answerQuery(q);
    assert.equal(res.matched, true, `no match: ${q}`);
    assert.equal(res.entry.id, id, `${q} -> ${res.entry?.id}, wanted ${id}`);
  }
  const addr = answerQuery("详细地址是什么");
  assert.ok(addr.text.includes("鄱阳街 86 号") && addr.src.includes("S6"));
  const addrEn = answerQuery("What is the address");
  assert.ok(addrEn.text.includes("86 Poyang Street"));
  const minor = answerQuery("未成年能不能入住");
  assert.ok(minor.text.includes("监护人") && minor.notice);
});

test("不知道就停下：无关问题不猜，答不上来时给出转前台提示；按提问语言作答", () => {
  for (const q of ["今天天气怎么样", "附近哪家热干面最好吃", "帮我订明天的房", "股票明天涨不涨", "What is the best hotpot in Wuhan?", "Can you recommend a good barber shop?"]) {
    const res = answerQuery(q);
    assert.equal(res.matched, false, q);
    assert.equal(res.text, UNKNOWN_REPLY[detectLang(q)]);
  }
  assert.equal(detectLang("几点可以入住？"), "zh");
  assert.equal(detectLang("What time is check-in?"), "en");
  assert.equal(answerQuery("What time is check-in?").lang, "en");
  assert.equal(answerQuery("早餐几点").lang, "zh");
  assert.equal(normalizeText("Wi-Fi  密码？"), "wi fi 密码");
});

test("寒暄与闲聊直接答，不转前台：中英文都识别，知识库问题优先", () => {
  assert.ok(SMALL_TALK.length >= 8);
  assert.equal(new Set(SMALL_TALK.map((e) => e.id)).size, SMALL_TALK.length);
  for (const e of SMALL_TALK) {
    assert.ok(e.zh.length && e.en.length, `${e.id} patterns`);
    assert.ok(e.a.zh.length >= 10 && e.a.en.length >= 20, `${e.id} bilingual answers`);
    assert.ok(!/!/.test(e.a.en), `${e.id} english calm`);
  }

  const cases = [
    ["hello", "st-greet"], ["Hello!", "st-greet"], ["hi there", "st-greet"], ["good morning", "st-greet"],
    ["how are you?", "st-howru"], ["what's up", "st-howru"],
    ["thanks", "st-thanks"], ["thank you", "st-thanks"],
    ["ok", "st-ok"], ["got it", "st-ok"],
    ["bye", "st-bye"], ["good night", "st-bye"],
    ["who are you?", "st-who"], ["are you a robot?", "st-who"], ["what can you do", "st-who"],
    ["can you speak Chinese?", "st-lang"],
    ["talk to a human", "st-human"], ["front desk please", "st-human"],
    ["this building is beautiful", "st-praise"],
    ["tell me a joke", "st-joke"], ["i'm bored", "st-joke"],
    ["你好", "st-greet"], ["您好呀", "st-greet"], ["在吗", "st-greet"], ["早上好", "st-greet"],
    ["你好吗", "st-howru"], ["谢谢", "st-thanks"], ["多谢啦", "st-thanks"],
    ["好的", "st-ok"], ["嗯嗯", "st-ok"], ["收到", "st-ok"],
    ["再见", "st-bye"], ["拜拜", "st-bye"], ["晚安", "st-bye"],
    ["你是谁", "st-who"], ["你是机器人吗", "st-who"], ["你能做什么", "st-who"],
    ["你会说英文吗", "st-lang"], ["转人工", "st-human"], ["找前台", "st-human"],
    ["这栋楼真漂亮", "st-praise"], ["讲个笑话", "st-joke"], ["好无聊", "st-joke"]
  ];
  for (const [q, id] of cases) {
    const res = answerQuery(q);
    assert.equal(res.matched, true, `small talk unmatched: ${q}`);
    assert.equal(res.smallTalk, true, `not small talk: ${q}`);
    assert.equal(res.talkId, id, `${q} -> ${res.talkId}, wanted ${id}`);
    assert.equal(res.lang, detectLang(q), `${q} reply language`);
    assert.ok(!res.notice && res.src.length === 0, `${q} no notice or sources`);
  }

  // 知识库优先：带实质内容的问题不被寒暄抢走
  for (const [q, id] of [["你好，几点可以入住？", "ci-time"], ["hi, what time is breakfast?", "bf-time"], ["谢谢，wifi密码是多少", "fac-wifi"]]) {
    const res = answerQuery(q);
    assert.equal(res.matched, true, q);
    assert.ok(!res.smallTalk, `kb question hijacked: ${q}`);
    assert.equal(res.entry.id, id, `${q} -> ${res.entry?.id}`);
  }
  assert.equal(detectSmallTalk("今天天气怎么样", "zh"), null);
});

test("转前台交接单：字段完整、编号可读、摘要只带最近对话、可复制成中英文文本", () => {
  const now = new Date(2026, 11, 18, 10, 21, 7);
  const ticket = buildHandoffTicket({
    room: "302",
    lang: "zh",
    question: "早餐含在房费里吗？",
    transcript: [
      { role: "guest", text: "早餐含在房费里吗？", time: now.toISOString() },
      { role: "desk", text: "要看你的预订套餐。", time: now.toISOString() }
    ],
    now,
    seq: 1
  });
  assert.equal(ticket.no, "R-102107-01");
  assert.equal(ticket.room, "302");
  assert.equal(ticket.lang, "zh");
  assert.equal(ticket.status, "waiting");
  assert.equal(ticket.transcript.length, 2);
  assert.equal(ticket.takenAt, null);
  assert.ok(ticket.createdAt.startsWith("2026-12-18T"));

  const textZh = formatTicketText(ticket);
  assert.ok(textZh.includes("【转前台交接单 R-102107-01】"));
  assert.ok(textZh.includes("房号：302"));
  assert.ok(textZh.includes("住客问题：早餐含在房费里吗？"));
  assert.ok(textZh.includes("对话摘要："));
  assert.ok(textZh.includes("住客: 早餐含在房费里吗？"));

  const en = buildHandoffTicket({ room: "", lang: "en", question: "Who built Bagong House?", transcript: [], now, seq: 2 });
  assert.equal(en.no, "R-102107-02");
  const textEn = formatTicketText(en);
  assert.ok(textEn.includes("[Front desk handover R-102107-02]"));
  assert.ok(textEn.includes("Room: not given"));
  assert.ok(textEn.includes("Guest question: Who built Bagong House?"));

  const many = buildHandoffTicket({
    room: "101",
    lang: "zh",
    question: "q",
    transcript: Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? "desk" : "guest", text: `m${i}` })),
    now,
    seq: 3
  });
  assert.equal(many.transcript.length, 8);
  assert.equal(many.transcript[0].text, "m4");

  // 接起后的双向对话：消息追加到单据里，不改原对象，空消息与非法角色忽略
  assert.deepEqual(ticket.messages, []);
  const at = new Date(2026, 11, 18, 10, 22, 8);
  const withGuest = appendTicketMessage(ticket, "guest", "  前台在吗？  ", at, 1);
  assert.equal(withGuest.messages.length, 1);
  assert.equal(withGuest.messages[0].from, "guest");
  assert.equal(withGuest.messages[0].text, "前台在吗？");
  assert.equal(withGuest.messages[0].time, at.toISOString());
  assert.equal(ticket.messages.length, 0);
  const withReply = appendTicketMessage(withGuest, "desk", "在的，请讲。", at, 2);
  assert.deepEqual(
    withReply.messages.map((m) => `${m.from}:${m.text}`),
    ["guest:前台在吗？", "desk:在的，请讲。"]
  );
  assert.notEqual(withReply.messages[0].id, withReply.messages[1].id);
  assert.equal(appendTicketMessage(withReply, "guest", "   ", at, 3).messages.length, 2);
  assert.equal(appendTicketMessage(withReply, "bot", "hi", at, 3).messages.length, 2);
});

test("页面文件齐全，说明写清能做与不做，文案过 AI 味体检且不出现禁用词", () => {
  const html = fs.readFileSync(path.join(PAGE, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(PAGE, "stay.css"), "utf8");
  const app = fs.readFileSync(path.join(PAGE, "app.js"), "utf8");
  const kbFile = fs.readFileSync(path.join(PAGE, "kb.js"), "utf8");

  assert.ok(html.includes("/orders/32/stay.css") && html.includes("/orders/32/app.js"));
  assert.ok(html.includes("/orders/32/desk.html"), "absolute links so the page also works at the site root");
  assert.ok(html.includes('id="handoffBtn"') && html.includes('id="deskView"') && html.includes('id="modalRoot"'));
  assert.ok(html.includes('id="scopeItems"') && html.includes('id="sourcesList"'));
  assert.ok(app.includes("localStorage") || (kbFile + app).includes("HANDOFF_KEY"));
  assert.ok(app.includes("formatTicketText") && app.includes('addEventListener("storage"'));
  assert.ok(app.includes("openSourceModal") && app.includes("openHandoff"));
  assert.ok(css.includes("#efe3c8") && css.includes("#c23a2b") && css.includes("#2d6a5a"));
  assert.ok(!/backdrop-filter/i.test(css), "no glassmorphism");
  assert.ok(!/purple|#8b5cf6|#a855f7/i.test(css), "no purple theme");

  // 说明完整：不做什么 + 自拟须知说明 + 无出处转前台
  assert.ok(NOT_IN_SCOPE.zh.some((s) => s.includes("不猜")));
  assert.ok(NOT_IN_SCOPE.zh.some((s) => s.includes("改订单")));
  assert.ok(INTRO.en.toLowerCase().includes("source"));
  assert.ok(UNKNOWN_REPLY.zh.includes("不猜") && UNKNOWN_REPLY.zh.includes("前台"));

  const copyZh = [
    ...KB.map((e) => `${e.q.zh}\n${e.a.zh}`),
    ...SMALL_TALK.map((e) => e.a.zh),
    INTRO.zh,
    UNKNOWN_REPLY.zh,
    ...NOT_IN_SCOPE.zh
  ].join("\n");
  const copyEn = [...KB.map((e) => `${e.q.en}\n${e.a.en}`), ...SMALL_TALK.map((e) => e.a.en), INTRO.en, UNKNOWN_REPLY.en, ...NOT_IN_SCOPE.en].join("\n");
  const flavor = checkAiFlavor(copyZh);
  assert.ok(flavor.score >= 90, `style score=${flavor.score} hits=${JSON.stringify(flavor.hits)}`);
  assert.equal(flavor.hits.length, 0);
  assert.ok(!/!/.test(copyEn), "English copy should stay calm without exclamation marks");

  const banned = ["赋能", "一站式", "全链路", "闭环", "颠覆", "引领", "领先", "无缝", "极致", "打造", "助力", "开箱即用", "降本增效", "数智化", "大模型", "智能体", "人工智能"];
  for (const w of banned) {
    assert.ok(!copyZh.includes(w), `banned word in copy: ${w}`);
    assert.ok(!html.includes(w) && !app.includes(w), `banned word in page: ${w}`);
  }
  assert.ok(!/\bAI\b/.test(html + app + kbFile), "interface must not use the term AI");
});

test("独立前台页 desk.html：共用同一份交接单存储，可单独窗口打开并与住客页同步", () => {
  const html = fs.readFileSync(path.join(PAGE, "desk.html"), "utf8");
  const page = fs.readFileSync(path.join(PAGE, "desk-page.js"), "utf8");
  assert.ok(html.includes("./stay.css") && html.includes("./desk-page.js"));
  assert.ok(html.includes('id="deskBoard"') && html.includes('id="statWaiting"') && html.includes('id="soundBtn"'));
  assert.ok(page.includes("HANDOFF_KEY") && page.includes('addEventListener("storage"'), "must sync via localStorage storage event");
  assert.ok(page.includes("formatTicketText"), "desk page should reuse slip text formatter");
  assert.ok(/data-take|dataset\.take/.test(page) && /data-done|dataset\.done/.test(page));
  assert.ok(page.includes('status: "taken"') && page.includes('status: "done"'));
  // 接起后在单据里直接与住客对话
  assert.ok(page.includes("appendTicketMessage") && page.includes("chat-form") && page.includes("chat-thread"));
  assert.ok(page.includes('ticket.status !== "taken"') || page.includes("statusOf(ticket) !== \"taken\""), "desk replies only while picked up");
  const guestApp = fs.readFileSync(path.join(PAGE, "app.js"), "utf8");
  assert.ok(guestApp.includes("appendTicketMessage") && guestApp.includes("ticketReplyForm") && guestApp.includes("sendGuestReply"));
  assert.ok(guestApp.includes("updateModalChat") && guestApp.includes("renderTicketThread"));
  assert.ok(cssHasChat(), "chat styles present in stay.css");
  function cssHasChat() {
    const css = fs.readFileSync(path.join(PAGE, "stay.css"), "utf8");
    return css.includes(".chat-thread") && css.includes(".chat-bubble") && css.includes(".chat-form");
  }
  const main = fs.readFileSync(path.join(PAGE, "index.html"), "utf8");
  assert.ok(main.includes('href="/orders/32/desk.html"'), "guest page should link to standalone desk page");
  assert.ok(!/\bAI\b/.test(html + page), "standalone desk page must not use the term AI");
  const literals = [...page.matchAll(/"([^"\n]*)"|`([^`\n]*)`/g)].map((m) => m[1] ?? m[2]);
  for (const lit of literals) assert.ok(!lit.includes("!"), `exclamation in desk page copy: ${lit}`);
});

test("模型兜底守门：空话、UNSURE、明确不确定拒收；超长截句；顺带提前台不误杀", () => {
  assert.equal(checkAiReply(""), null);
  assert.equal(checkAiReply("   "), null);
  assert.equal(checkAiReply(null), null);
  assert.equal(checkAiReply("UNSURE"), null);
  assert.equal(checkAiReply("这个我不确定，unsure"), null);
  assert.equal(checkAiReply("请转前台确认"), null);
  assert.equal(checkAiReply("建议联系前台核实"), null);
  assert.equal(checkAiReply("我无法核实这条信息"), null);
  assert.equal(checkAiReply("Please check with the front desk."), null);
  assert.equal(checkAiReply("Ask the front desk for details."), null);
  assert.equal(checkAiReply("I'm not sure about that."), null);
  assert.equal(checkAiReply("长".repeat(501)), null, "no sentence boundary → reject");
  const long = "步行约一公里，二十分钟能到。".repeat(40);
  const trimmed = checkAiReply(long);
  assert.ok(trimmed && trimmed.length <= 500 && trimmed.endsWith("。"), "long answer trimmed at sentence boundary");
  assert.equal(checkAiReply("早餐时间是 07:00–10:00，在一楼餐厅。"), "早餐时间是 07:00–10:00，在一楼餐厅。");
  assert.equal(checkAiReply("  Breakfast is served 7:00–10:00 am.  "), "Breakfast is served 7:00–10:00 am.");
  assert.ok(checkAiReply("不远，步行约一公里。具体路线可让前台帮你在地图上标一下。"), "incidental front-desk mention must pass");
});

test("知识库优先、模型只兜底、语音填输入框不自动发送：页面接线齐全", () => {
  const app = fs.readFileSync(path.join(PAGE, "app.js"), "utf8");
  const html = fs.readFileSync(path.join(PAGE, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(PAGE, "stay.css"), "utf8");
  // KB 优先：只有 matched:false 才调模型
  assert.ok(app.includes("if (!res.matched) askModel(text, reply)"), "model only on KB miss");
  assert.ok(app.includes("checkAiReply"), "model reply must pass the guard");
  assert.ok(app.includes("UNSURE"), "system prompt must instruct UNSURE on doubt");
  assert.ok(app.includes("/api/stay/chat"), "model call goes through the site backend (/api/stay/chat), key never in page");
  assert.ok(html.includes("/api/source.zip"), "page links to the source zip via the api channel");
  assert.ok(!/apiKey|Bearer |\bsk-[A-Za-z0-9]{16,}/.test(app + html), "no credentials in the page");
  // 语音：识别结果进输入框，发送仍靠表单提交
  assert.ok(html.includes('id="micBtn"') && html.includes('type="button"'), "mic is a button, not submit");
  assert.ok(app.includes("SpeechRecognition") && app.includes("webkitSpeechRecognition"));
  assert.ok(app.includes("zh-CN") && app.includes("en-US"), "recognition follows the page language");
  assert.ok(app.includes("els.askInput.value"), "transcript fills the input box");
  assert.ok(!/recognition[\s\S]{0,400}sendQuestion/.test(app), "voice must not auto-send");
  assert.ok(css.includes(".mic-btn") && css.includes(".ai-pending"));
});

test("接入接口 /api/stay：无 Key 503 回落，配 Key 走 OpenAI 兼容网关，失败不重试", async () => {
  const mk = async (env, fetchImpl, body = { messages: [{ role: "user", content: "早餐几点" }] }) => {
    const handler = createStayHandler({
      sendJson: (res, status, data) => { res.status = status; res.data = data; },
      readJson: async () => body,
      env,
      configFile: path.join(ROOT, "__no_such_stay_config.json"),
      fetchImpl
    });
    const res = {};
    await handler({ method: "POST" }, res, ["api", "stay", "chat"]);
    return res;
  };
  // 无 Key → 503 fallback（页面自动走本地知识库），且不外泄配置
  const bare = await mk({}, async () => { throw new Error("must not call upstream"); });
  assert.equal(bare.status, 503);
  assert.equal(bare.data.mode, "fallback");
  assert.ok(!/Bearer|secret|test-key/i.test(JSON.stringify(bare.data)));
  // 配 Key → 200 online；Key 只放请求头，不回显
  let calls = 0;
  const ok = await mk({ STAY_LLM_API_KEY: "test-key", STAY_LLM_MODEL: "kimi-k3.1-pro" }, async (url, init) => {
    calls++;
    assert.ok(url.endsWith("/chat/completions"), "openai-compatible endpoint");
    assert.equal(init.headers.Authorization, "Bearer test-key");
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "早餐 7:00–10:00。" } }] }) };
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.mode, "online");
  assert.equal(ok.data.text, "早餐 7:00–10:00。");
  assert.equal(calls, 1);
  assert.ok(!JSON.stringify(ok.data).includes("test-key"), "key never echoed");
  // 网关 429 → 502 fallback，只试 1 次不重试
  let tries = 0;
  const busy = await mk({ STAY_LLM_API_KEY: "k" }, async () => { tries++; return { ok: false, status: 429, json: async () => ({}) }; });
  assert.equal(busy.status, 502);
  assert.equal(busy.data.mode, "fallback");
  assert.equal(tries, 1);
  // 空消息 → 400
  const bad = await mk({}, async () => { throw new Error("x"); }, { messages: [] });
  assert.equal(bad.status, 400);
  // 状态接口：无 Key 模板模式
  const handler = createStayHandler({
    sendJson: (res, status, data) => { res.status = status; res.data = data; },
    readJson: async () => ({}),
    env: {},
    configFile: path.join(ROOT, "__no_such_stay_config.json"),
    fetchImpl: async () => { throw new Error("no"); }
  });
  const st = {};
  await handler({ method: "GET" }, st, ["api", "stay", "status"]);
  assert.deepEqual(st.data, { configured: false, mode: "template", model: "" });
});

test("页面填的 Key（llmKey）走本站转发：只进请求头、不回显、不落盘；页面有模型设置入口", async () => {
  const app = fs.readFileSync(path.join(PAGE, "app.js"), "utf8");
  assert.ok(app.includes("stay_llm_cfg_v1") && app.includes("llmPanel") && app.includes("llmKey"), "page keeps the key in this browser and forwards it via /api/stay/chat");
  assert.ok(app.includes("API Key") && app.includes("Model setup"), "bilingual model setup copy present");
  const seen = {};
  const handler = createStayHandler({
    sendJson: (res, status, data) => { res.status = status; res.data = data; },
    readJson: async () => ({ llmKey: "page-key-123", llmModel: "custom-model", messages: [{ role: "user", content: "早餐几点" }] }),
    env: {},
    configFile: path.join(ROOT, "__no_such_stay_config.json"),
    fetchImpl: async (url, init) => {
      seen.url = url;
      seen.auth = init.headers.Authorization;
      seen.body = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "早餐 7:00–10:00。" } }] }) };
    }
  });
  const res = {};
  await handler({ method: "POST" }, res, ["api", "stay", "chat"]);
  assert.equal(res.status, 200);
  assert.equal(res.data.mode, "online");
  assert.equal(seen.auth, "Bearer page-key-123");
  assert.equal(seen.body.model, "custom-model");
  assert.ok(seen.url.endsWith("/chat/completions"));
  assert.ok(!JSON.stringify(res.data).includes("page-key-123"), "key never echoed");
});
