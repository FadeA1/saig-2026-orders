import { KB, SOURCES, CATEGORIES, FRONT_DESK, INTRO, NOT_IN_SCOPE, UNKNOWN_REPLY } from "./kb.js";
import { answerQuery, detectLang, buildHandoffTicket, formatTicketText, stampOf, HANDOFF_KEY, appendTicketMessage, checkAiReply } from "./desk.js";

const STR = {
  zh: {
    docTitle: "巴公房子住客问询值班台 · Bagong House Guest Desk",
    kicker: "值班播报 · 住客问询",
    pageTitle: "巴公房子住客问询值班台",
    subtitle: "入住 · 早餐 · 设施 · 周边 · 交通 · 这栋楼的历史",
    tabGuest: "住客问询",
    tabDesk: "前台值班台",
    onairTag: "现在播报",
    onairText: "入住 15:00 起 · 退房次日 12:00 前 · 早餐 07:00–10:00（示例须知，以酒店前台当日告知为准）",
    scopeKey: "本台不做",
    scopeTitle: "本台说明",
    scopeLead: "能答什么、不做什么，先写在前面。",
    scopeFine: "运营类信息（入住、早餐、房卡、寄存等）为演示用自拟须知，以酒店前台当日告知为准；历史类信息只采用公开出处，并标明来源级别。",
    sourcesTitle: "资料出处",
    sourcesHint: "历史回答里的绿色 [S#] 标签可点开看原文；链接抓取日期 2026-12-18。",
    sourceOpen: "查看原文 ↗",
    sourceType: "来源级别",
    sourceDate: "发布 / 整理日期",
    sourceNote: "引用要点",
    sourceClose: "关闭",
    indexTitle: "问询目录",
    indexCount: `${KB.length} 组`,
    sourceCount: `${SOURCES.length} 条`,
    chatTitle: "问询窗口",
    quickLabel: "常问",
    roomPlaceholder: "房号（可不填）",
    handoffBtn: "一键转前台",
    askPlaceholder: "输入问题，比如：几点可以入住？",
    askBtn: "问一下",
    answerLabel: "值班台回答",
    answerLabelChat: "值班台答话",
    answerLabelAi: "值班台回答 · 联网查证补充，未经前台核实",
    answerLabelUnverified: "手头资料没核实到 · 换个问法或转前台",
    aiPending: "资料里没现成答案，正在请模型查证…",
    aiFail: "模型这次没接上，先按资料答。",
    micStart: "在听，请说话…说完自动填进输入框",
    micStop: "语音已停",
    micUnsupported: "这个浏览器不支持语音输入，请直接打字",
    micDenied: "没拿到麦克风权限，请在浏览器设置里允许，或直接打字",
    micEmpty: "没听清，请再说一遍或直接打字",
    introLabel: "值班台播报",
    matchedPrefix: "对应问答",
    noticeTag: "自拟须知 · 以酒店前台当日告知为准",
    askHandoff: "转前台",
    inlineHandoff: "转前台",
    unknownHint: "也可以点左侧目录直接选题",
    guestLabel: "住客",
    deskLabelShort: "值班台",
    systemHanded: "已转前台 · 交接单 {no}",
    defaultQuestion: "住客请求前台协助",
    modalKicker: "转前台交接单",
    modalTitle: "已送到前台值班台",
    modalLead: "交接单已经出现在前台值班台，前台会尽快接起。前台接起后，您可以在下面直接和前台对话。",
    modalTime: "转接时间",
    modalRoom: "房号",
    modalLang: "语言",
    modalQuestion: "住客问题",
    modalSummary: "对话摘要",
    roomEmpty: "未填",
    langZh: "中文",
    langEn: "English",
    statusWaiting: "等待接起",
    statusWaitingLive: "等待前台接起… 交接单已在前台值班台显示。",
    statusTaken: "前台已接起",
    statusDone: "前台已处理",
    modalCopy: "复制交接单",
    modalCall: "拨打前台",
    modalCallNote: "演示号码：027-0000-0000（上线前换成真实前台电话）。也可让前台拨房间内线 0。",
    modalClose: "关闭",
    copied: "交接单已复制",
    chatTitle: "与前台对话",
    chatWaiting: "前台接起后，可以在这里继续和前台对话。",
    chatEmpty: "前台已接起，有问题可以直接在这里说。",
    chatActiveNote: "前台已接起 · 消息实时同步",
    chatDoneNote: "前台已标记处理，对话已归档。",
    chatPlaceholder: "给前台发消息，回车发送…",
    chatSend: "发送",
    chatDeskWho: "前台",
    openChat: "打开对话",
    newDeskMsg: "前台发来新消息 · 交接单 {no}",
    copyFail: "复制没成功，请手动选中交接单文字复制",
    deskSub: "住客点“一键转前台”后，交接单会出现在这里；接起或标记已处理，住客端会同步看到状态。要在单据里直接回复住客，请点右上角“独立前台页”。",
    deskDemoHint: "演示提示：点右上角“独立前台页”在新窗口打开前台看板，两个窗口实时同步。",
    deskEmpty: "还没有转接单。住客端点“一键转前台”后，这里会立刻出现。",
    deskTake: "接起",
    deskDone: "标记已处理",
    deskTakenAt: "接起于",
    deskDoneAt: "处理于",
    deskRoom: "房号",
    deskLang: "语言",
    deskQuestion: "住客问题",
    deskSummary: "对话摘要",
    deskPhoneTitle: "前台联系方式",
    deskPhoneNote: "地址：鄱阳街 86 号（据公开攻略）。演示号码上线前请替换为酒店真实前台电话。",
    deskOpen: "独立前台页 ↗",
    deskCountLabel: "待接起",
    clockPrefix: "值班时间",
    llmBtn: "模型设置",
    llmBtnOn: "模型设置 · 已填 Key",
    llmTitle: "接入模型（可选）",
    llmHint: "把模型网关的 Key 填在这里，资料里没现成答案时由模型补充回答。Key 只存在这台设备的浏览器里，提问时经本站服务转发，不写入服务器文件、不回显、不写日志。不填时走本地知识库，全流程照常可用。",
    llmKeyLabel: "API Key",
    llmKeyPh: "粘贴你的 API Key",
    llmModelLabel: "模型名（可不填）",
    llmModelPh: "默认 kimi-k3.1-pro",
    llmSave: "保存并启用",
    llmClear: "清除 Key",
    llmClose: "关闭",
    llmSaved: "已保存，这把 Key 只留在本机浏览器",
    llmCleared: "已清除 Key，回到本地知识库",
    llmNeedKey: "先填 API Key 再保存"
  },
  en: {
    docTitle: "Bagong House Guest Desk · 巴公房子住客问询值班台",
    kicker: "ON AIR · GUEST ENQUIRIES",
    pageTitle: "Bagong House Guest Desk",
    subtitle: "Check-in · Breakfast · Facilities · Nearby · Getting here · The history",
    tabGuest: "Guest desk",
    tabDesk: "Front desk",
    onairTag: "ON AIR",
    onairText: "Check-in from 3:00 pm · Check-out by 12:00 noon · Breakfast 7:00–10:00 am (demo house rules — the front desk's word on the day is final)",
    scopeKey: "WE DON'T",
    scopeTitle: "What this desk does",
    scopeLead: "What we can answer and what we won't do, up front.",
    scopeFine: "Operations info (check-in, breakfast, key cards, luggage and so on) is draft house rules for this demo — the front desk's word on the day is final. History facts use public sources only, with the source type shown.",
    sourcesTitle: "Sources",
    sourcesHint: "Green [S#] chips on history answers open the source card; links accessed 18 Dec 2026.",
    sourceOpen: "Open original ↗",
    sourceType: "Source type",
    sourceDate: "Published / compiled",
    sourceNote: "What it supports",
    sourceClose: "Close",
    indexTitle: "Question index",
    indexCount: `${KB.length} Q&As`,
    sourceCount: `${SOURCES.length} items`,
    chatTitle: "Ask the desk",
    quickLabel: "POPULAR",
    roomPlaceholder: "Room no. (optional)",
    handoffBtn: "Call front desk",
    askPlaceholder: "Type a question, e.g. What time is breakfast?",
    askBtn: "Ask",
    answerLabel: "Desk answer",
    answerLabelChat: "Desk reply",
    answerLabelAi: "Desk answer · model-assisted, not verified by the desk",
    answerLabelUnverified: "Not in my notes · try rephrasing, or the front desk",
    aiPending: "No ready answer in my notes — checking with the model…",
    aiFail: "The model didn't respond this time; answering from my notes.",
    micStart: "Listening… your words will land in the input box",
    micStop: "Voice input stopped",
    micUnsupported: "This browser doesn't support voice input — please type",
    micDenied: "Microphone permission was denied — allow it in browser settings, or type",
    micEmpty: "Didn't catch that — try again or type",
    introLabel: "Desk notice",
    matchedPrefix: "Matched Q&A",
    noticeTag: "Demo house rules · front desk's word on the day is final",
    askHandoff: "Front desk",
    inlineHandoff: "Front desk",
    unknownHint: "You can also pick a question from the index",
    guestLabel: "Guest",
    deskLabelShort: "Desk",
    systemHanded: "Passed to the front desk · slip {no}",
    defaultQuestion: "Guest requests front desk assistance",
    modalKicker: "FRONT DESK HANDOVER SLIP",
    modalTitle: "Your slip is on the front desk board",
    modalLead: "The front desk can see your slip now and will pick it up shortly. Once picked up, you can chat with them right here.",
    modalTime: "Sent at",
    modalRoom: "Room",
    modalLang: "Language",
    modalQuestion: "Guest question",
    modalSummary: "Conversation summary",
    roomEmpty: "not given",
    langZh: "中文",
    langEn: "English",
    statusWaiting: "Waiting",
    statusWaitingLive: "Waiting for the front desk to pick up… your slip is on their board.",
    statusTaken: "Picked up by front desk",
    statusDone: "Resolved by front desk",
    modalCopy: "Copy slip",
    modalCall: "Call the front desk",
    modalCallNote: "Demo number: 027-0000-0000 (replace with the real front desk line before launch). Guests can also dial 0 from the room.",
    modalClose: "Close",
    copied: "Slip copied",
    chatTitle: "Chat with the front desk",
    chatWaiting: "Once the front desk picks up, you can reply here.",
    chatEmpty: "The front desk has picked up. Ask your question here.",
    chatActiveNote: "Picked up · messages sync live",
    chatDoneNote: "Resolved by the front desk — conversation archived.",
    chatPlaceholder: "Message the front desk, Enter to send…",
    chatSend: "Send",
    chatDeskWho: "Front desk",
    openChat: "Open chat",
    newDeskMsg: "New message from the front desk · slip {no}",
    copyFail: "Copy didn't work — please select the slip text and copy it manually",
    deskSub: "When a guest taps “Call front desk”, the slip lands here. Pick it up or mark it done, and the guest's page updates to match. To reply to the guest on the slip, tap “Standalone front desk ↗” at the top right.",
    deskDemoHint: "Demo tip: tap “Standalone front desk ↗” at the top right to open the desk board in its own window. The two windows stay in sync.",
    deskOpen: "Standalone front desk ↗",
    deskEmpty: "No handover slips yet. When a guest taps “Call front desk”, it shows up here right away.",
    deskTake: "Pick up",
    deskDone: "Mark resolved",
    deskTakenAt: "Picked up",
    deskDoneAt: "Resolved",
    deskRoom: "Room",
    deskLang: "Language",
    deskQuestion: "Guest question",
    deskSummary: "Conversation summary",
    deskPhoneTitle: "Front desk contact",
    deskPhoneNote: "Address: 86 Poyang Street (per a public guide). Replace the demo number with the hotel's real front desk line before launch.",
    deskCountLabel: "Waiting",
    clockPrefix: "On duty",
    llmBtn: "Model setup",
    llmBtnOn: "Model setup · key saved",
    llmTitle: "Connect a model (optional)",
    llmHint: "Paste your model gateway key here to let a model answer questions that are not in the notes. The key stays in this browser only; it is forwarded through this site's own service on each question and is never written to server files, echoed back or logged. Without a key the local knowledge base still handles the full flow.",
    llmKeyLabel: "API Key",
    llmKeyPh: "Paste your API key",
    llmModelLabel: "Model name (optional)",
    llmModelPh: "default kimi-k3.1-pro",
    llmSave: "Save & enable",
    llmClear: "Clear key",
    llmClose: "Close",
    llmSaved: "Saved. The key stays in this browser only.",
    llmCleared: "Key cleared. Back to the local knowledge base.",
    llmNeedKey: "Enter an API key before saving"
  }
};

const SOURCE_SHORT = {
  S1: { zh: "中国新闻网", en: "China News Service" },
  S2: { zh: "武汉市政府网", en: "Wuhan Gov" },
  S3: { zh: "长江云", en: "Hubei TV" },
  S4: { zh: "街头博物馆说明牌", en: "Street Museum plaque" },
  S5: { zh: "360 百科", en: "360 Baike" },
  S6: { zh: "携程攻略", en: "Trip.com guide" },
  S7: { zh: "搜狐视频", en: "Sohu video" },
  S8: { zh: "美篇游记", en: "Meipian note" }
};

const QUICK = [
  { id: "ci-time", zh: "几点入住 / 退房", en: "Check-in / out" },
  { id: "bf-time", zh: "早餐时间", en: "Breakfast" },
  { id: "fac-wifi", zh: "Wi-Fi 密码", en: "Wi-Fi" },
  { id: "tr-metro", zh: "最近地铁", en: "Nearest metro" },
  { id: "nb-see", zh: "附近好逛", en: "Nearby" },
  { id: "hi-who", zh: "谁建的楼", en: "Who built it" }
];

const TYPE_EN = {
  "官方媒体": "Official media",
  "政府网站": "Government website",
  "省级媒体": "Provincial media",
  "说明牌（转引）": "On-site plaque (quoted)",
  "百科（二手）": "Encyclopedia (secondary)",
  "公开攻略（UGC）": "Public guide (UGC)",
  "公开出行信息（UGC）": "Public transport info (UGC)",
  "公开游记（UGC）": "Travel note (UGC)"
};

const state = {
  lang: "zh",
  view: "guest",
  messages: [],
  modalTicketId: null,
  modalSourceId: null,
  seenDesk: {}
};
let msgSeq = 0;
let lastDeskSig = "";
let toastTimer = null;

const els = {};
for (const id of [
  "kicker", "pageTitle", "subtitle", "tabGuestLabel", "tabDeskLabel", "deskBadge",
  "onairTag", "onairText", "onairClock", "scopeKey", "scopeItems",
  "indexTitle", "indexCount", "indexBody", "chatTitle", "roomInput", "handoffBtn",
  "quickLabel", "quickRow", "chatLog", "askForm", "askInput", "askBtn", "micBtn",
  "scopeTitle", "scopeLead", "scopeList", "scopeFine",
  "sourcesTitle", "sourcesHint", "sourceCount", "sourcesList",
  "guestView", "deskView", "deskTitle", "deskCount", "deskOpenLink", "deskSub", "deskDemoHint", "deskBoard",
  "deskPhoneTitle", "deskPhoneName", "deskPhoneExt", "deskPhoneLink", "deskPhoneNote",
  "modalRoot", "toast"
]) {
  els[id] = document.getElementById(id);
}

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function t() {
  return STR[state.lang];
}

function sourceTitle(src) {
  return state.lang === "zh" ? src.titleZh : src.titleEn;
}

function sourceNote(src) {
  return state.lang === "zh" ? src.noteZh : src.noteEn;
}

function sourceType(src) {
  return state.lang === "zh" ? src.type : (TYPE_EN[src.type] || src.type);
}

function findEntry(id) {
  return KB.find((e) => e.id === id) || null;
}

function findSource(id) {
  return SOURCES.find((s) => s.id === id) || null;
}

/* ---------- Storage ---------- */
function loadHandoffs() {
  try {
    const raw = localStorage.getItem(HANDOFF_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveHandoffs(list) {
  try {
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    /* storage may be unavailable; the desk view still works in this tab */
  }
  window.dispatchEvent(new Event("bg32-updated"));
}

function updateHandoff(id, patch) {
  const list = loadHandoffs().map((x) => (x.id === id ? { ...x, ...patch } : x));
  saveHandoffs(list);
}

function statusInfo(ticket) {
  const s = t();
  if (ticket.status === "taken") {
    return { key: "taken", tag: s.statusTaken, live: `${s.statusTaken} · ${stampOf(ticket.takenAt)}` };
  }
  if (ticket.status === "done") {
    return { key: "done", tag: s.statusDone, live: `${s.statusDone} · ${stampOf(ticket.doneAt)}` };
  }
  return { key: "waiting", tag: s.statusWaiting, live: s.statusWaitingLive };
}

/* ---------- Toast ---------- */
function showToast(text) {
  els.toast.textContent = text;
  els.toast.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 2200);
}

/* ---------- Static labels ---------- */
function applyStatic() {
  const s = t();
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  document.title = s.docTitle;
  els.kicker.textContent = s.kicker;
  els.pageTitle.textContent = s.pageTitle;
  els.subtitle.textContent = s.subtitle;
  els.tabGuestLabel.textContent = s.tabGuest;
  els.tabDeskLabel.textContent = s.tabDesk;
  els.onairTag.textContent = s.onairTag;
  els.onairText.textContent = s.onairText;
  els.scopeKey.textContent = s.scopeKey;
  els.indexTitle.textContent = s.indexTitle;
  els.indexCount.textContent = s.indexCount;
  els.chatTitle.textContent = s.chatTitle;
  els.quickLabel.textContent = s.quickLabel;
  els.roomInput.placeholder = s.roomPlaceholder;
  els.handoffBtn.textContent = s.handoffBtn;
  els.askInput.placeholder = s.askPlaceholder;
  els.askBtn.textContent = s.askBtn;
  els.micBtn.setAttribute("aria-label", state.lang === "zh" ? "语音输入" : "Voice input");
  els.micBtn.title = state.lang === "zh" ? "语音输入" : "Voice input";
  els.scopeTitle.textContent = s.scopeTitle;
  els.scopeLead.textContent = s.scopeLead;
  els.scopeFine.textContent = s.scopeFine;
  els.sourcesTitle.textContent = s.sourcesTitle;
  els.sourcesHint.textContent = s.sourcesHint;
  els.sourceCount.textContent = s.sourceCount;
  els.deskTitle.textContent = s.tabDesk;
  els.deskOpenLink.textContent = s.deskOpen;
  els.deskSub.textContent = s.deskSub;
  els.deskDemoHint.textContent = s.deskDemoHint;
  els.deskPhoneTitle.textContent = s.deskPhoneTitle;
  els.deskPhoneName.textContent = state.lang === "zh" ? FRONT_DESK.labelZh : FRONT_DESK.labelEn;
  els.deskPhoneExt.textContent = state.lang === "zh" ? FRONT_DESK.extensionZh : FRONT_DESK.extensionEn;
  els.deskPhoneLink.textContent = state.lang === "zh" ? FRONT_DESK.phoneLabelZh : FRONT_DESK.phoneLabelEn;
  els.deskPhoneLink.href = FRONT_DESK.phone;
  els.deskPhoneNote.textContent = s.deskPhoneNote;
  els.scopeItems.replaceChildren(...NOT_IN_SCOPE[state.lang].map((text) => h("span", { text })));
  syncLlmTexts();
  document.querySelectorAll(".lang-switch button").forEach((b) => b.classList.toggle("is-on", b.dataset.lang === state.lang));
  document.querySelectorAll(".view-switch button").forEach((b) => b.classList.toggle("is-on", b.dataset.view === state.view));
  renderIndex();
  renderQuick();
  renderSources();
  renderChat();
  if (state.modalTicketId || state.modalSourceId) renderModals();
  lastDeskSig = "";
  if (state.view === "desk") renderDesk();
  tick();
}

/* ---------- Index, quick chips, sources ---------- */
function renderIndex() {
  els.indexBody.replaceChildren();
  let n = 0;
  for (const cat of CATEGORIES) {
    const entries = KB.filter((e) => e.cat === cat.id);
    if (!entries.length) continue;
    els.indexBody.append(
      h("div", { class: "index-cat" }, h("h3", { text: cat[state.lang] }), h("span", { class: "mono", text: String(entries.length) }))
    );
    for (const entry of entries) {
      n += 1;
      els.indexBody.append(
        h(
          "button",
          { type: "button", class: "index-item", "data-entry": entry.id },
          h("span", { class: "idx mono", text: String(n).padStart(2, "0") }),
          h("span", { class: "qtext", text: entry.q[state.lang] })
        )
      );
    }
  }
}

function renderQuick() {
  els.quickRow.replaceChildren();
  for (const q of QUICK) {
    const entry = findEntry(q.id);
    if (!entry) continue;
    els.quickRow.append(
      h("button", { type: "button", class: "quick-chip", "data-entry": q.id, title: entry.q[state.lang], text: q[state.lang] })
    );
  }
}

function renderSources() {
  const s = t();
  els.sourcesList.replaceChildren();
  for (const src of SOURCES) {
    const detail = h(
      "div",
      { class: "source-detail" },
      h("p", { text: sourceNote(src) }),
      h("p", { class: "source-meta", text: `${src.publisher} · ${src.date} · ${sourceType(src)}` }),
      h("p", {}, h("a", { href: src.url, target: "_blank", rel: "noopener noreferrer", text: `${s.sourceOpen} ` }), h("span", { class: "source-meta mono", text: `[${src.id}]` }))
    );
    const item = h(
      "details",
      { class: "source-item", "data-type": src.type },
      h(
        "summary",
        {},
        h("span", { class: "source-tag", text: `[${src.id}]` }),
        h("span", { class: "source-title", text: sourceTitle(src) })
      ),
      detail
    );
    els.sourcesList.append(item);
  }
}

/* ---------- Chat ---------- */
function scrollChat() {
  requestAnimationFrame(() => {
    els.chatLog.scrollTop = els.chatLog.scrollHeight;
  });
}

function renderChat() {
  const s = t();
  els.chatLog.replaceChildren();
  if (!state.messages.length) {
    state.messages.push({ id: "intro", role: "intro", time: new Date().toISOString() });
  }
  for (const m of state.messages) {
    if (m.role === "intro") {
      const card = h(
        "article",
        { class: "desk-card" },
        h(
          "div",
          { class: "desk-card-head" },
          h("span", { class: "desk-card-label", text: s.introLabel }),
          h("span", { class: "desk-card-time mono", text: stampOf(m.time) })
        ),
        h("p", { class: "desk-card-text", text: INTRO[state.lang] })
      );
      els.chatLog.append(h("div", { class: "msg msg-desk" }, card));
      continue;
    }
    if (m.role === "guest") {
      els.chatLog.append(
        h(
          "div",
          { class: "msg msg-guest" },
          h("span", { class: "msg-meta", text: `${s.guestLabel} · ${stampOf(m.time)}` }),
          h("div", { class: "bubble", text: m.text })
        )
      );
      continue;
    }
    if (m.role === "system") {
      const sys = h("div", { class: "msg msg-system" }, h("span", { text: m.text }));
      if (m.ticketId) {
        sys.append(h("button", { type: "button", class: "sys-open", text: s.openChat, onclick: () => openTicketModal(m.ticketId) }));
      }
      els.chatLog.append(sys);
      continue;
    }
    // desk answer
    const label = m.aiPending ? s.answerLabel : m.matched ? (m.smallTalk ? s.answerLabelChat : m.ai ? s.answerLabelAi : s.answerLabel) : s.answerLabelUnverified;
    const card = h("article", { class: `desk-card${m.matched || m.aiPending ? "" : " is-unverified"}` });
    const head = h("div", { class: "desk-card-head" });
    head.append(h("span", { class: "desk-card-label", text: label }));
    if (m.matched && m.entryId) {
      const entry = findEntry(m.entryId);
      if (entry) head.append(h("span", { class: "desk-card-matched", text: `${s.matchedPrefix} · ${entry.q[m.lang || "zh"]}` }));
    }
    head.append(h("span", { class: "desk-card-time mono", text: stampOf(m.time) }));
    card.append(head);
    if (m.aiPending) {
      card.append(h("p", { class: "desk-card-text ai-pending", text: s.aiPending }));
      els.chatLog.append(h("div", { class: "msg msg-desk" }, card));
      continue;
    }
    card.append(h("p", { class: "desk-card-text", text: m.text }));

    if (m.matched) {
      const tags = h("div", { class: "desk-card-tags" });
      if (m.notice) tags.append(h("span", { class: "tag-notice", text: s.noticeTag }));
      for (const sid of m.src || []) {
        const src = findSource(sid);
        if (!src) continue;
        const short = SOURCE_SHORT[sid] ? SOURCE_SHORT[sid][state.lang] : sid;
        tags.append(
          h("button", {
            type: "button",
            class: "src-chip",
            title: sourceTitle(src),
            text: `[${sid}] ${short}`,
            onclick: () => openSourceModal(sid)
          })
        );
      }
      if (!m.smallTalk) {
        if (m.ai) tags.append(h("span", { class: "tag-notice", text: s.noticeTag }));
        tags.append(h("span", { class: "tags-spacer" }));
        tags.append(
          h("button", {
            type: "button",
            class: "btn btn-sm btn-ghost handoff-mini",
            text: s.askHandoff,
            onclick: () => openHandoff()
          })
        );
      }
      if (tags.childNodes.length) card.append(tags);
    } else {
      card.append(
        h(
          "div",
          { class: "unknown-actions" },
          h("span", { class: "hint", text: s.unknownHint }),
          h("button", { type: "button", class: "btn btn-ghost btn-sm", text: s.inlineHandoff, onclick: () => openHandoff() })
        )
      );
    }
    els.chatLog.append(h("div", { class: "msg msg-desk" }, card));
  }
  scrollChat();
}

function sendQuestion(raw, forcedLang) {
  const text = String(raw || "").trim();
  if (!text) return;
  state.messages.push({ id: `m_${++msgSeq}`, role: "guest", text, time: new Date().toISOString() });
  const res = answerQuery(text, forcedLang);
  const reply = {
    id: `m_${++msgSeq}`,
    role: "desk",
    matched: res.matched,
    smallTalk: Boolean(res.smallTalk),
    entryId: res.entry ? res.entry.id : null,
    text: res.text,
    lang: res.lang,
    notice: res.notice,
    src: res.src,
    ai: false,
    aiPending: !res.matched,
    time: new Date().toISOString()
  };
  state.messages.push(reply);
  els.askInput.value = "";
  renderChat();
  if (!res.matched) askModel(text, reply);
}

/* ---------- Model fallback: KB first, model only on a miss ---------- */
const AI_ENDPOINTS = ["/api/stay/chat", "/api/opc/chat"];
// Page-level model key (optional): saved in this browser's localStorage only; sent to our own /api/stay/chat per question.
const LLM_CFG_KEY = "stay_llm_cfg_v1";
function loadLlmCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(LLM_CFG_KEY) || "{}");
    return { key: String(raw.key || ""), model: String(raw.model || "") };
  } catch {
    return { key: "", model: "" };
  }
}
function saveLlmCfg(cfg) {
  try {
    localStorage.setItem(LLM_CFG_KEY, JSON.stringify({ key: String(cfg.key || ""), model: String(cfg.model || "") }));
  } catch {
    /* storage may be unavailable */
  }
}
const AI_TIMEOUT_MS = 25000;

function modelSystemPrompt(lang) {
  const facts = KB.map((e) => `- ${e.q.zh} / ${e.q.en}: ${lang === "en" ? e.a.en : e.a.zh}`).join("\n");
  if (lang === "en") {
    return [
      "You are the guest enquiry desk of Bagong House, a historic hotel at 86 Poyang Street, Jiang'an District, Wuhan, Hubei.",
      "Verified house notes (demo rules; the front desk's word on the day is final):",
      facts,
      "Rules: answer in English, plain text, at most 200 words, no exclamation marks.",
      "Only state facts you are confident about. Never invent hotel policies, prices, phone numbers or availability.",
      "If the notes above answer the question, use them. If you are not sure, or the answer needs the hotel to confirm (bookings, prices, ID checks, special requests), reply with exactly: UNSURE",
      "Do not promise anything on behalf of the hotel."
    ].join("\n");
  }
  return [
    "你是武汉巴公房子（湖北省武汉市江岸区鄱阳街 86 号）的住客问询值班台。",
    "已核实的店方须知（演示自拟，以酒店前台当日告知为准）：",
    facts,
    "规则：用中文回答，纯文本，不超过 200 字，不用感叹号。",
    "只说有把握的事实，不得编造酒店政策、价格、电话或房态。",
    "上面须知能回答就用须知；拿不准、或需要酒店确认的（订房、价格、证件核验、特殊要求），只回复一个词：UNSURE",
    "不要替酒店做任何承诺。"
  ].join("\n");
}

async function askModel(question, replyMsg) {
  const lang = replyMsg.lang || detectLang(question);
  const llmCfg = loadLlmCfg();
  const payload = JSON.stringify({
    messages: [
      { role: "system", content: modelSystemPrompt(lang) },
      { role: "user", content: question.slice(0, 500) }
    ],
    maxTokens: 1200,
    temperature: 0.2,
    ...(llmCfg.key ? { llmKey: llmCfg.key, llmModel: llmCfg.model || "" } : {})
  });
  let data = null;
  for (const endpoint of AI_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(AI_TIMEOUT_MS)
      });
      if (res.status === 404 || res.status === 405) continue;
      if (res.ok) data = await res.json();
      break;
    } catch {
      data = null;
      break;
    }
  }
  const usable = data && typeof data.text === "string" ? checkAiReply(data.text) : null;
  const msg = state.messages.find((m) => m.id === replyMsg.id);
  if (!msg) return;
  msg.aiPending = false;
  if (usable) {
    msg.matched = true;
    msg.ai = true;
    msg.text = usable;
    msg.src = [];
    msg.notice = false;
  } else {
    msg.text = UNKNOWN_REPLY[lang] || UNKNOWN_REPLY.zh;
  }
  renderChat();
}

/* ---------- Model key panel (this browser only) ---------- */
let llmUi = null;

function initLlmUi() {
  if (llmUi) return;
  const actions = document.querySelector(".mast-actions");
  if (!actions) return;
  const btn = h("button", { type: "button", id: "llmBtn", class: "btn btn-ghost btn-sm" });
  actions.append(btn);
  const keyInput = h("input", { type: "password", id: "llmKeyInput", class: "llm-input", autocomplete: "off", spellcheck: "false" });
  const modelInput = h("input", { type: "text", id: "llmModelInput", class: "llm-input", autocomplete: "off", spellcheck: "false" });
  const panel = h("div", { id: "llmPanel", class: "llm-panel", hidden: true, role: "dialog", "aria-modal": "false" },
    h("p", { class: "llm-title", id: "llmPanelTitle" }),
    h("p", { class: "llm-hint", id: "llmHint" }),
    h("label", { class: "llm-label", id: "llmKeyLabel", for: "llmKeyInput" }),
    keyInput,
    h("label", { class: "llm-label", id: "llmModelLabel", for: "llmModelInput" }),
    modelInput,
    h("div", { class: "llm-row" },
      h("button", { type: "button", class: "btn btn-red btn-sm", id: "llmSave" }),
      h("button", { type: "button", class: "btn btn-ghost btn-sm", id: "llmClear" }),
      h("button", { type: "button", class: "btn btn-ghost btn-sm", id: "llmClose" })
    )
  );
  document.body.append(panel);
  btn.addEventListener("click", () => {
    if (panel.hidden) {
      const cfg = loadLlmCfg();
      keyInput.value = cfg.key;
      modelInput.value = cfg.model;
      panel.hidden = false;
      syncLlmTexts();
      keyInput.focus();
    } else {
      panel.hidden = true;
    }
  });
  panel.querySelector("#llmSave").addEventListener("click", () => {
    const k = keyInput.value.trim();
    if (!k) {
      showToast(t().llmNeedKey);
      keyInput.focus();
      return;
    }
    saveLlmCfg({ key: k, model: modelInput.value.trim() });
    panel.hidden = true;
    syncLlmTexts();
    showToast(t().llmSaved);
  });
  panel.querySelector("#llmClear").addEventListener("click", () => {
    saveLlmCfg({ key: "", model: "" });
    keyInput.value = "";
    modelInput.value = "";
    syncLlmTexts();
    showToast(t().llmCleared);
  });
  panel.querySelector("#llmClose").addEventListener("click", () => {
    panel.hidden = true;
  });
  llmUi = { btn, panel, keyInput, modelInput };
  syncLlmTexts();
}

function syncLlmTexts() {
  if (!llmUi) return;
  const s = t();
  const on = Boolean(loadLlmCfg().key);
  llmUi.btn.textContent = on ? s.llmBtnOn : s.llmBtn;
  llmUi.btn.classList.toggle("is-on", on);
  const q = (id) => llmUi.panel.querySelector("#" + id);
  q("llmPanelTitle").textContent = s.llmTitle;
  q("llmHint").textContent = s.llmHint;
  q("llmKeyLabel").textContent = s.llmKeyLabel;
  llmUi.keyInput.placeholder = s.llmKeyPh;
  q("llmModelLabel").textContent = s.llmModelLabel;
  llmUi.modelInput.placeholder = s.llmModelPh;
  q("llmSave").textContent = s.llmSave;
  q("llmClear").textContent = s.llmClear;
  q("llmClose").textContent = s.llmClose;
}

/* ---------- Handoff ---------- */
function buildTranscript() {
  return state.messages
    .filter((m) => m.role === "guest" || m.role === "desk")
    .map((m) => ({ role: m.role, text: m.text, time: m.time }));
}

function openHandoff() {
  const s = t();
  const guests = state.messages.filter((m) => m.role === "guest");
  const lastGuest = guests[guests.length - 1];
  const draft = els.askInput.value.trim();
  let question;
  let lang;
  if (lastGuest) {
    question = lastGuest.text;
    lang = detectLang(question);
  } else if (draft) {
    question = draft;
    lang = detectLang(draft);
    state.messages.push({ id: `m_${++msgSeq}`, role: "guest", text: draft, time: new Date().toISOString() });
    els.askInput.value = "";
    renderChat();
  } else {
    question = s.defaultQuestion;
    lang = state.lang;
  }
  const existing = loadHandoffs();
  const ticket = buildHandoffTicket({
    room: els.roomInput.value,
    lang,
    question,
    transcript: buildTranscript(),
    now: new Date(),
    seq: existing.length + 1
  });
  existing.unshift(ticket);
  saveHandoffs(existing);
  state.messages.push({
    id: `sys_${Date.now()}`,
    role: "system",
    text: STR[lang].systemHanded.replace("{no}", ticket.no),
    time: new Date().toISOString(),
    ticketId: ticket.id
  });
  renderChat();
  state.modalTicketId = ticket.id;
  state.modalSourceId = null;
  renderModals();
  tick();
}

async function copyTicket(id) {
  const ticket = loadHandoffs().find((x) => x.id === id);
  if (!ticket) return;
  const text = formatTicketText(ticket);
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    ok = false;
  }
  if (!ok) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.append(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    } catch {
      ok = false;
    }
  }
  showToast(ok ? t().copied : t().copyFail);
}

function closeModals() {
  state.modalTicketId = null;
  state.modalSourceId = null;
  renderModals();
}

function renderModals() {
  els.modalRoot.replaceChildren();
  if (state.modalSourceId) {
    renderSourceModal(findSource(state.modalSourceId));
    return;
  }
  if (state.modalTicketId) {
    const ticket = loadHandoffs().find((x) => x.id === state.modalTicketId);
    if (!ticket) {
      state.modalTicketId = null;
      return;
    }
    renderTicketModal(ticket);
  }
}

function overlay(onClose, card) {
  const ov = h("div", { class: "modal-overlay", role: "presentation" });
  ov.addEventListener("click", (e) => {
    if (e.target === ov) onClose();
  });
  ov.append(card);
  return ov;
}

function renderTicketModal(ticket) {
  const s = t();
  const st = statusInfo(ticket);
  const guestWho = s.guestLabel;
  const deskWho = s.deskLabelShort;

  const rows = h("div", { class: "modal-rows" });
  const addRow = (k, v) => {
    rows.append(h("div", { class: "modal-row" }, h("span", { class: "k", text: k }), h("span", { class: "v", text: v })));
  };
  addRow(s.modalTime, stampOf(ticket.createdAt));
  addRow(s.modalRoom, ticket.room || s.roomEmpty);
  addRow(s.modalLang, ticket.lang === "zh" ? s.langZh : s.langEn);
  addRow(s.modalQuestion, ticket.question);

  const summary = h("ul", { class: "modal-summary" });
  for (const m of ticket.transcript || []) {
    summary.append(
      h(
        "li",
        {},
        h("span", { class: "who", text: `${m.role === "guest" ? guestWho : deskWho}: ` }),
        h("span", { text: m.text })
      )
    );
  }
  const summaryRow = h(
    "div",
    { class: "modal-row" },
    h("span", { class: "k", text: s.modalSummary }),
    h("div", { class: "v" }, summary)
  );
  rows.append(summaryRow);

  const card = h(
    "div",
    { class: "modal-card", role: "dialog", "aria-modal": "true", "aria-label": s.modalKicker },
    h(
      "div",
      { class: "modal-head" },
      h("p", { class: "kicker", text: s.modalKicker }),
      h("span", { class: "mono", text: ticket.no })
    ),
    h(
      "div",
      { class: "modal-body" },
      h("h3", { class: "modal-title", text: s.modalTitle }),
      h("p", { class: "modal-ticket-no", text: `${s.modalKicker} · ${ticket.no}` }),
      h("p", { class: "modal-lead", text: s.modalLead }),
      rows,
      h("div", { id: "ticketLive", class: `ticket-live${st.key === "waiting" ? "" : ` is-${st.key}`}`, text: st.live }),
      buildTicketChat(ticket, st, s),
      h(
        "div",
        { class: "modal-actions" },
        h("button", { type: "button", class: "btn btn-ink", text: s.modalCopy, onclick: () => copyTicket(ticket.id) }),
        h("a", { class: "btn btn-green", href: FRONT_DESK.phone, text: s.modalCall }),
        h("span", { class: "spacer" }),
        h("button", { type: "button", class: "btn btn-ghost", text: s.modalClose, onclick: closeModals })
      ),
      h("p", { class: "modal-note", text: s.modalCallNote })
    )
  );
  els.modalRoot.append(overlay(closeModals, card));
  renderTicketThread(ticket, true);
}

function chatNoteFor(ticket, s) {
  if (ticket.status === "waiting") return s.chatWaiting;
  if (ticket.status === "taken") return s.chatActiveNote;
  return s.chatDoneNote;
}

function chatPlaceholderFor(ticket, s) {
  if (ticket.status === "waiting") return s.chatWaiting;
  if (ticket.status === "taken") return s.chatPlaceholder;
  return s.chatDoneNote;
}

function buildTicketChat(ticket, st, s) {
  const active = st.key === "taken";
  const thread = h("div", { class: "chat-thread", id: "ticketThread" });
  const input = h("input", {
    id: "ticketReplyInput",
    type: "text",
    maxlength: "500",
    autocomplete: "off",
    "aria-label": s.chatPlaceholder,
    placeholder: chatPlaceholderFor(ticket, s),
    disabled: !active
  });
  const send = h("button", { type: "submit", id: "ticketReplySend", class: "btn btn-ink btn-sm", text: s.chatSend, disabled: !active });
  const form = h("form", { class: "chat-form", id: "ticketReplyForm", autocomplete: "off" }, input, send);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    sendGuestReply(ticket.id);
  });
  return h(
    "div",
    { class: "modal-chat", id: "ticketChat" },
    h(
      "div",
      { class: "chat-box-head" },
      h("span", { class: "k", text: s.chatTitle }),
      h("span", { class: "chat-note", id: "ticketChatNote", text: chatNoteFor(ticket, s) })
    ),
    thread,
    form
  );
}

function renderTicketThread(ticket, force) {
  const box = document.getElementById("ticketThread");
  if (!box) return;
  const s = t();
  const msgs = ticket.messages || [];
  const sig = `${state.lang}|${ticket.status}|${msgs.map((m) => `${m.id}:${m.from}`).join(",")}`;
  if (!force && box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.replaceChildren();
  if (!msgs.length) {
    box.append(h("p", { class: "chat-empty", text: ticket.status === "waiting" ? s.chatWaiting : ticket.status === "taken" ? s.chatEmpty : s.chatDoneNote }));
    return;
  }
  for (const m of msgs) {
    box.append(
      h(
        "div",
        { class: `chat-msg ${m.from === "guest" ? "is-guest" : "is-desk"}` },
        h("span", { class: "chat-meta mono", text: `${m.from === "guest" ? s.guestLabel : s.chatDeskWho} · ${stampOf(m.time)}` }),
        h("div", { class: "chat-bubble", text: m.text })
      )
    );
  }
  box.scrollTop = box.scrollHeight;
}

function updateModalChat(ticket) {
  const s = t();
  const box = document.getElementById("ticketThread");
  if (!box) return;
  const active = ticket.status === "taken";
  const note = document.getElementById("ticketChatNote");
  const noteText = chatNoteFor(ticket, s);
  if (note && note.textContent !== noteText) note.textContent = noteText;
  const input = document.getElementById("ticketReplyInput");
  const send = document.getElementById("ticketReplySend");
  if (input && input.disabled === active) {
    input.disabled = !active;
    input.placeholder = chatPlaceholderFor(ticket, s);
  }
  if (send && send.disabled === active) send.disabled = !active;
  renderTicketThread(ticket, false);
}

function sendGuestReply(ticketId) {
  const input = document.getElementById("ticketReplyInput");
  const text = input ? input.value.trim() : "";
  if (!text) return;
  const list = loadHandoffs();
  const ticket = list.find((x) => x.id === ticketId);
  if (!ticket || ticket.status !== "taken") return;
  const now = new Date();
  const next = appendTicketMessage(ticket, "guest", text, now, (ticket.messages || []).length + 1);
  saveHandoffs(list.map((x) => (x.id === ticketId ? next : x)));
  input.value = "";
  state.messages.push({ id: `m_${++msgSeq}`, role: "guest", text, time: now.toISOString() });
  renderChat();
  updateModalLive();
  tick();
  input.focus();
}

function openTicketModal(ticketId) {
  state.modalTicketId = ticketId;
  state.modalSourceId = null;
  renderModals();
  tick();
}

function updateModalLive() {
  if (!state.modalTicketId) return;
  const ticket = loadHandoffs().find((x) => x.id === state.modalTicketId);
  const live = document.getElementById("ticketLive");
  if (!ticket) {
    closeModals();
    return;
  }
  if (!live) return;
  const st = statusInfo(ticket);
  live.textContent = st.live;
  live.className = `ticket-live${st.key === "waiting" ? "" : ` is-${st.key}`}`;
  updateModalChat(ticket);
}

function openSourceModal(id) {
  state.modalSourceId = id;
  state.modalTicketId = null;
  renderModals();
}

function renderSourceModal(src) {
  if (!src) {
    state.modalSourceId = null;
    return;
  }
  const s = t();
  const card = h(
    "div",
    { class: "modal-card", role: "dialog", "aria-modal": "true", "aria-label": s.sourcesTitle },
    h(
      "div",
      { class: "modal-head" },
      h("p", { class: "kicker", text: s.sourcesTitle }),
      h("span", { class: "mono", text: `[${src.id}] · ${sourceType(src)}` })
    ),
    h(
      "div",
      { class: "modal-body" },
      h("h3", { class: "source-modal-title", text: sourceTitle(src) }),
      h("p", { class: "source-meta", text: `${src.publisher} · ${s.sourceDate} ${src.date}` }),
      h("p", { class: "source-meta", text: `${s.sourceType}：${sourceType(src)}` }),
      h("p", { class: "source-modal-note", text: sourceNote(src) }),
      h("p", {}, h("a", { class: "source-modal-link", href: src.url, target: "_blank", rel: "noopener noreferrer", text: `${src.url} ↗` })),
      h(
        "div",
        { class: "modal-actions" },
        h("a", { class: "btn btn-green", href: src.url, target: "_blank", rel: "noopener noreferrer", text: s.sourceOpen }),
        h("span", { class: "spacer" }),
        h("button", { type: "button", class: "btn btn-ghost", text: s.sourceClose, onclick: closeModals })
      )
    )
  );
  els.modalRoot.append(overlay(closeModals, card));
}

/* ---------- Front desk board ---------- */
function renderDesk() {
  const s = t();
  const tickets = loadHandoffs();
  const waiting = tickets.filter((x) => x.status === "waiting").length;
  els.deskCount.textContent = `${s.deskCountLabel} ${waiting}`;
  els.deskBoard.replaceChildren();
  if (!tickets.length) {
    els.deskBoard.append(h("div", { class: "desk-empty", text: s.deskEmpty }));
    return;
  }
  for (const ticket of tickets) {
    const st = statusInfo(ticket);
    const card = h("article", { class: `ticket is-${st.key}` });
    card.append(
      h(
        "div",
        { class: "ticket-top" },
        h("span", { class: "ticket-no mono", text: ticket.no }),
        h("span", { class: `ticket-status st-${st.key}`, text: st.tag })
      )
    );
    card.append(h("div", { class: "ticket-time mono", text: stampOf(ticket.createdAt) }));

    const fields = h("div", { class: "ticket-fields" });
    fields.append(
      h("div", { class: "ticket-field" }, h("span", { class: "k", text: s.deskRoom }), h("span", { class: "v", text: ticket.room || s.roomEmpty })),
      h("div", { class: "ticket-field" }, h("span", { class: "k", text: s.deskLang }), h("span", { class: "v", text: ticket.lang === "zh" ? s.langZh : s.langEn }))
    );
    fields.append(
      h("div", { class: "ticket-field wide" }, h("span", { class: "k", text: s.deskQuestion }), h("span", { class: "v", text: ticket.question }))
    );
    const sumList = h("ul", { class: "ticket-summary" });
    for (const m of ticket.transcript || []) {
      sumList.append(
        h(
          "li",
          {},
          h("span", { class: "who", text: `${m.role === "guest" ? s.guestLabel : s.deskLabelShort}: ` }),
          h("span", { text: m.text })
        )
      );
    }
    fields.append(
      h("div", { class: "ticket-field wide" }, h("span", { class: "k", text: s.deskSummary }), sumList)
    );
    card.append(fields);

    const actions = h("div", { class: "ticket-actions" });
    if (ticket.status === "waiting") {
      actions.append(
        h("button", {
          type: "button",
          class: "btn btn-red btn-sm",
          "data-take": ticket.id,
          text: s.deskTake
        })
      );
    } else if (ticket.status === "taken") {
      actions.append(
        h("button", {
          type: "button",
          class: "btn btn-green btn-sm",
          "data-done": ticket.id,
          text: s.deskDone
        })
      );
      actions.append(h("span", { class: "ticket-stamp", text: `${s.deskTakenAt} ${stampOf(ticket.takenAt)}` }));
    } else {
      actions.append(h("span", { class: "ticket-stamp", text: `${s.deskTakenAt} ${stampOf(ticket.takenAt)} · ${s.deskDoneAt} ${stampOf(ticket.doneAt)}` }));
    }
    card.append(actions);
    els.deskBoard.append(card);
  }
}

/* ---------- Ticker ---------- */
function tick() {
  els.onairClock.textContent = `${t().clockPrefix} ${stampOf(new Date())}`;
  const tickets = loadHandoffs();
  const waiting = tickets.filter((x) => x.status === "waiting").length;
  els.deskBadge.textContent = String(waiting);
  if (state.view === "desk") {
    const sig = tickets.map((x) => `${x.id}:${x.status}:${x.takenAt || ""}:${x.doneAt || ""}`).join("|") + `|${state.lang}`;
    if (sig !== lastDeskSig) {
      lastDeskSig = sig;
      renderDesk();
    }
  }
  updateModalLive();
  notifyDeskMessages(tickets);
}

function notifyDeskMessages(tickets) {
  const s = t();
  for (const ticket of tickets) {
    const count = (ticket.messages || []).filter((m) => m.from === "desk").length;
    const prev = state.seenDesk[ticket.id];
    if (prev !== undefined && count > prev && state.modalTicketId !== ticket.id) {
      showToast(s.newDeskMsg.replace("{no}", ticket.no));
    }
    state.seenDesk[ticket.id] = count;
  }
}

/* ---------- Navigation ---------- */
function setLang(lang) {
  if (lang !== "zh" && lang !== "en") return;
  state.lang = lang;
  syncUrl();
  applyStatic();
}

function setView(view) {
  state.view = view === "desk" ? "desk" : "guest";
  els.guestView.hidden = state.view !== "guest";
  els.deskView.hidden = state.view !== "desk";
  syncUrl();
  applyStatic();
}

function syncUrl() {
  try {
    const url = new URL(window.location.href);
    if (state.lang === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    if (state.view === "desk") url.searchParams.set("view", "desk");
    else url.searchParams.delete("view");
    history.replaceState(null, "", url);
  } catch {
    /* file:// or sandboxed contexts */
  }
}

/* ---------- Events ---------- */
document.querySelectorAll(".lang-switch button").forEach((b) => {
  b.addEventListener("click", () => setLang(b.dataset.lang));
});
document.querySelectorAll(".view-switch button").forEach((b) => {
  b.addEventListener("click", () => setView(b.dataset.view));
});

els.indexBody.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-entry]");
  if (!btn) return;
  const entry = findEntry(btn.dataset.entry);
  if (entry) sendQuestion(entry.q[state.lang], state.lang);
});

els.quickRow.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-entry]");
  if (!btn) return;
  const entry = findEntry(btn.dataset.entry);
  if (entry) sendQuestion(entry.q[state.lang], state.lang);
});

els.askForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendQuestion(els.askInput.value);
});

els.handoffBtn.addEventListener("click", () => openHandoff());

/* ---------- Voice input: transcript lands in the box, the guest presses send ---------- */
const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
let recognition = null;
let micOn = false;

function setMicOn(on) {
  micOn = on;
  els.micBtn.classList.toggle("is-on", on);
  els.micBtn.setAttribute("aria-pressed", on ? "true" : "false");
}

function stopVoice() {
  if (recognition) {
    try {
      recognition.stop();
    } catch {
      /* already stopped */
    }
  }
  setMicOn(false);
}

els.micBtn.addEventListener("click", () => {
  const s = t();
  if (!SpeechRecognitionCtor) {
    showToast(s.micUnsupported);
    return;
  }
  if (micOn) {
    stopVoice();
    showToast(s.micStop);
    return;
  }
  recognition = new SpeechRecognitionCtor();
  recognition.lang = state.lang === "zh" ? "zh-CN" : "en-US";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  const baseText = els.askInput.value.trim();
  let finalText = "";
  recognition.addEventListener("result", (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const piece = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += piece;
      else interim += piece;
    }
    els.askInput.value = [baseText, finalText + interim].filter(Boolean).join(baseText && state.lang === "en" ? " " : "");
  });
  recognition.addEventListener("end", () => {
    setMicOn(false);
    els.askInput.value = [baseText, finalText].filter(Boolean).join(baseText && state.lang === "en" ? " " : "");
    if (!finalText.trim() && !baseText) showToast(t().micEmpty);
    els.askInput.focus();
  });
  recognition.addEventListener("error", (e) => {
    setMicOn(false);
    if (e.error === "not-allowed" || e.error === "service-not-allowed") showToast(t().micDenied);
    else if (e.error === "no-speech") showToast(t().micEmpty);
    else showToast(t().micUnsupported);
  });
  try {
    recognition.start();
    setMicOn(true);
    showToast(s.micStart);
  } catch {
    setMicOn(false);
    showToast(s.micUnsupported);
  }
});

els.deskBoard.addEventListener("click", (e) => {
  const take = e.target.closest("button[data-take]");
  if (take) {
    updateHandoff(take.dataset.take, { status: "taken", takenAt: new Date().toISOString() });
    tick();
    return;
  }
  const done = e.target.closest("button[data-done]");
  if (done) {
    updateHandoff(done.dataset.done, { status: "done", doneAt: new Date().toISOString() });
    tick();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && (state.modalTicketId || state.modalSourceId)) closeModals();
});

window.addEventListener("storage", (e) => {
  if (e.key === HANDOFF_KEY) tick();
});
window.addEventListener("bg32-updated", () => tick());

/* ---------- Boot ---------- */
(function boot() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("lang") === "en") state.lang = "en";
  const wantDesk = params.get("view") === "desk" || window.location.hash === "#desk";
  state.view = wantDesk ? "desk" : "guest";
  els.guestView.hidden = state.view !== "guest";
  els.deskView.hidden = state.view !== "desk";
  state.messages.push({ id: "intro", role: "intro", time: new Date().toISOString() });
  initLlmUi();
  applyStatic();
  if (state.view === "desk") renderDesk();
  setInterval(tick, 1000);
})();
