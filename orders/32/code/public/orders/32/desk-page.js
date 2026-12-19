import { FRONT_DESK } from "./kb.js";
import { HANDOFF_KEY, stampOf, formatTicketText, appendTicketMessage } from "./desk.js";

const STR = {
  zh: {
    docTitle: "前台值班台 · Front Desk Board",
    kicker: "值班播报 · 前台值班台",
    pageTitle: "前台值班台",
    subtitle: "住客转接单实时同步 · 接起后住客端立刻看到",
    onairTag: "现在播报",
    onairText: "住客点“一键转前台”后，交接单会在 1 秒内出现在这里；接起后住客端弹窗会同步显示“前台已接起”。",
    boardTitle: "转接单看板",
    deskSub: "按待接起 → 处理中 → 已处理排序。点“接起”后住客端立刻看到状态变化，也可以直接在单据里和住客对话。",
    chatTitle: "与住客对话",
    chatNoteTaken: "已接起 · 消息实时同步到住客弹窗",
    chatNoteDone: "已处理 · 对话归档",
    chatPlaceholder: "回复住客，回车发送…",
    chatPlaceholderDone: "已标记处理，不能再发送",
    chatSend: "发送",
    chatEmpty: "住客还没发来新消息。可以先打个招呼，或直接回复住客的问题。",
    chatGuestWho: "住客",
    waitLabel: "待接起",
    takeLabel: "处理中",
    doneLabel: "已处理",
    guideTitle: "演示步骤",
    guideSteps: [
      "住客页点右上角“住客问询页 ↗”，在新窗口打开并把两个窗口左右并排。",
      "在住客页问一个问题，或直接输入答不上来的问题（比如“附近哪家热干面最好吃？”）。",
      "在住客页点“一键转前台”，本页立刻出现交接单；打开提示音后会响两声。",
      "在本页点“接起”，在单据下方直接和住客对话；住客端弹窗实时收到。演示完再点“标记已处理”归档。",
      "点“清空记录”可以把演示数据清掉，重新来一遍。"
    ],
    guestLink: "住客问询页 ↗",
    soundOff: "提示音：关",
    soundOn: "提示音：开",
    clearBtn: "清空记录",
    clearConfirm: "确定清空全部转接单记录？住客页和本页会一起清空。",
    cleared: "记录已清空",
    fileWarn: "当前是直接双击文件打开的，住客页与本页可能无法共享交接单。请用 http://127.0.0.1:4173/orders/32/desk.html 或 http://127.0.0.1:4180/orders/32/desk.html 打开。",
    boardCount: (n) => `共 ${n} 单`,
    empty: "还没有转接单",
    emptySub: "到住客页点“一键转前台”，这里会立刻出现交接单。",
    take: "接起",
    done: "标记已处理",
    copy: "复制交接单",
    copied: "交接单已复制",
    copyFail: "复制没成功，请手动选中交接单文字复制",
    waitingElapsed: (t) => `已等待 ${t}`,
    waiting: "等待接起",
    taken: "已接起",
    resolved: "已处理",
    room: "房号",
    roomEmpty: "未填",
    lang: "语言",
    langZh: "中文",
    langEn: "English",
    question: "住客问题",
    summary: "对话摘要",
    guestWho: "住客",
    deskWho: "值班台",
    takenAt: "接起于",
    doneAt: "处理于",
    phoneTitle: "前台联系方式",
    phoneNote: "地址：鄱阳街 86 号（据公开攻略）。演示号码上线前请替换为酒店真实前台电话。",
    clockPrefix: "值班时间"
  },
  en: {
    docTitle: "Front Desk Board · 前台值班台",
    kicker: "ON AIR · FRONT DESK BOARD",
    pageTitle: "Front Desk Board",
    subtitle: "Guest handover slips sync live · guests see it the moment you pick up",
    onairTag: "ON AIR",
    onairText: "When a guest taps “Call front desk”, the slip appears here within a second. Pick it up and the guest's slip updates to “Picked up by front desk”.",
    boardTitle: "Handover slips",
    deskSub: "Ordered waiting → in progress → resolved. Tap “Pick up” and the guest's page updates straight away; you can also chat with the guest right on the slip.",
    chatTitle: "Chat with the guest",
    chatNoteTaken: "Picked up · replies sync to the guest's slip live",
    chatNoteDone: "Resolved · conversation archived",
    chatPlaceholder: "Reply to the guest, Enter to send…",
    chatPlaceholderDone: "Resolved — replies are closed",
    chatSend: "Send",
    chatEmpty: "No new messages from the guest yet. Say hello, or reply to their question.",
    chatGuestWho: "Guest",
    waitLabel: "Waiting",
    takeLabel: "In progress",
    doneLabel: "Resolved",
    guideTitle: "How to demo",
    guideSteps: [
      "On the guest page, tap “Guest desk ↗” at the top right and put the two windows side by side.",
      "Ask a question on the guest page, or type one the desk cannot verify (e.g. “Where can I get the best hot dry noodles?”).",
      "Tap “Call front desk” on the guest page. A slip appears here at once, with a beep if sound is on.",
      "Tap “Pick up” here and reply right on the slip; the guest's slip updates live. Tap “Mark resolved” when done.",
      "Use “Clear” to wipe the demo records and run it again."
    ],
    guestLink: "Guest desk ↗",
    soundOff: "Sound: off",
    soundOn: "Sound: on",
    clearBtn: "Clear",
    clearConfirm: "Clear all handover slips? Both the guest page and this page will be emptied.",
    cleared: "Records cleared",
    fileWarn: "This file was opened directly, so the guest page and this page may not share slips. Open it via http://127.0.0.1:4173/orders/32/desk.html or http://127.0.0.1:4180/orders/32/desk.html instead.",
    boardCount: (n) => `${n} slip${n === 1 ? "" : "s"}`,
    empty: "No handover slips yet",
    emptySub: "Tap “Call front desk” on the guest page and the slip shows up here right away.",
    take: "Pick up",
    done: "Mark resolved",
    copy: "Copy slip",
    copied: "Slip copied",
    copyFail: "Copy didn't work — please select the slip text and copy it manually",
    waitingElapsed: (t) => `Waiting ${t}`,
    waiting: "Waiting",
    taken: "Picked up",
    resolved: "Resolved",
    room: "Room",
    roomEmpty: "not given",
    lang: "Language",
    langZh: "中文",
    langEn: "English",
    question: "Guest question",
    summary: "Conversation summary",
    guestWho: "Guest",
    deskWho: "Desk",
    takenAt: "Picked up",
    doneAt: "Resolved",
    phoneTitle: "Front desk contact",
    phoneNote: "Address: 86 Poyang Street (per a public guide). Replace the demo number with the hotel's real front desk line before launch.",
    clockPrefix: "On duty"
  }
};

const state = { lang: "zh", lastSig: "", sound: false, knownWaiting: null };
let toastTimer = null;
let audioCtx = null;

const els = {};
for (const id of [
  "kicker", "pageTitle", "subtitle", "onairTag", "onairText", "clock",
  "fileWarn", "boardTitle", "boardCount", "deskSub", "deskBoard",
  "statWaiting", "waitCount", "waitLabel", "takeCount", "takeLabel", "doneCount", "doneLabel",
  "guideTitle", "guideSteps", "phoneTitle", "phoneName", "phoneExt", "phoneLink", "phoneNote",
  "soundBtn", "clearBtn", "guestLink", "toast"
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
    /* storage may be unavailable; the board still works in this tab */
  }
  window.dispatchEvent(new Event("bg32-updated"));
}

function updateHandoff(id, patch) {
  const list = loadHandoffs().map((x) => (x.id === id ? { ...x, ...patch } : x));
  saveHandoffs(list);
}

/* ---------- Sound & toast ---------- */
function beep() {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t0 = audioCtx.currentTime;
    [880, 660].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      const at = t0 + i * 0.18;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.06, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(at);
      osc.stop(at + 0.17);
    });
  } catch {
    /* audio is a convenience; ignore failures */
  }
}

function showToast(text) {
  els.toast.textContent = text;
  els.toast.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("is-on"), 2200);
}

/* ---------- Formatting ---------- */
function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m >= 60) {
    const hh = Math.floor(m / 60);
    return `${hh}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function statusOf(ticket) {
  if (ticket.status === "taken") return "taken";
  if (ticket.status === "done") return "done";
  return "waiting";
}

const STATUS_ORDER = { waiting: 0, taken: 1, done: 2 };

function sortTickets(tickets) {
  return [...tickets].sort((a, b) => {
    const d = STATUS_ORDER[statusOf(a)] - STATUS_ORDER[statusOf(b)];
    if (d !== 0) return d;
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
}

/* ---------- Static labels ---------- */
function applyStatic() {
  const s = t();
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  els.kicker.textContent = s.kicker;
  els.pageTitle.textContent = s.pageTitle;
  els.subtitle.textContent = s.subtitle;
  els.onairTag.textContent = s.onairTag;
  els.onairText.textContent = s.onairText;
  els.clock.textContent = `${s.clockPrefix} ${stampOf(new Date())}`;
  els.fileWarn.textContent = s.fileWarn;
  els.boardTitle.textContent = s.boardTitle;
  els.deskSub.textContent = s.deskSub;
  els.waitLabel.textContent = s.waitLabel;
  els.takeLabel.textContent = s.takeLabel;
  els.doneLabel.textContent = s.doneLabel;
  els.guideTitle.textContent = s.guideTitle;
  els.guideSteps.replaceChildren(...s.guideSteps.map((step) => h("li", { text: step })));
  els.phoneTitle.textContent = s.phoneTitle;
  els.phoneName.textContent = state.lang === "zh" ? FRONT_DESK.labelZh : FRONT_DESK.labelEn;
  els.phoneExt.textContent = state.lang === "zh" ? FRONT_DESK.extensionZh : FRONT_DESK.extensionEn;
  els.phoneLink.textContent = state.lang === "zh" ? FRONT_DESK.phoneLabelZh : FRONT_DESK.phoneLabelEn;
  els.phoneLink.href = FRONT_DESK.phone;
  els.phoneNote.textContent = s.phoneNote;
  els.soundBtn.textContent = state.sound ? s.soundOn : s.soundOff;
  els.soundBtn.setAttribute("aria-pressed", state.sound ? "true" : "false");
  els.clearBtn.textContent = s.clearBtn;
  els.guestLink.textContent = s.guestLink;
  document.querySelectorAll(".lang-switch button").forEach((b) => b.classList.toggle("is-on", b.dataset.lang === state.lang));
  state.lastSig = "";
  refresh(true);
}

/* ---------- Board ---------- */
function renderBoard(tickets) {
  const s = t();
  els.deskBoard.replaceChildren();
  if (!tickets.length) {
    els.deskBoard.append(
      h("div", { class: "dk-empty" }, h("span", { text: s.empty }), h("small", { text: s.emptySub }))
    );
    return;
  }
  for (const ticket of sortTickets(tickets)) {
    const st = statusOf(ticket);
    const card = h("article", { class: `ticket is-${st}`, "data-ticket": ticket.id });
    card.append(
      h(
        "div",
        { class: "ticket-top" },
        h(
          "div",
          {},
          h("span", { class: "ticket-no mono", text: ticket.no }),
          " ",
          h("span", { class: "ticket-wait mono", "data-created": ticket.createdAt || "" })
        ),
        h("span", { class: `ticket-status st-${st}`, text: st === "waiting" ? s.waiting : st === "taken" ? s.taken : s.resolved })
      )
    );
    card.append(h("div", { class: "ticket-time mono", text: stampOf(ticket.createdAt) }));

    const fields = h("div", { class: "ticket-fields" });
    fields.append(
      h("div", { class: "ticket-field" }, h("span", { class: "k", text: s.room }), h("span", { class: "v", text: ticket.room || s.roomEmpty })),
      h("div", { class: "ticket-field" }, h("span", { class: "k", text: s.lang }), h("span", { class: "v", text: ticket.lang === "zh" ? s.langZh : s.langEn }))
    );
    fields.append(
      h("div", { class: "ticket-field wide" }, h("span", { class: "k", text: s.question }), h("span", { class: "v", text: ticket.question }))
    );
    const sumList = h("ul", { class: "ticket-summary" });
    for (const m of ticket.transcript || []) {
      sumList.append(
        h(
          "li",
          {},
          h("span", { class: "who", text: `${m.role === "guest" ? s.guestWho : s.deskWho}: ` }),
          h("span", { text: m.text })
        )
      );
    }
    fields.append(h("div", { class: "ticket-field wide" }, h("span", { class: "k", text: s.summary }), sumList));
    card.append(fields);

    const actions = h("div", { class: "ticket-actions" });
    if (st === "waiting") {
      actions.append(h("button", { type: "button", class: "btn btn-red btn-sm", "data-take": ticket.id, text: s.take }));
    } else if (st === "taken") {
      actions.append(h("button", { type: "button", class: "btn btn-green btn-sm", "data-done": ticket.id, text: s.done }));
      actions.append(h("span", { class: "ticket-stamp", text: `${s.takenAt} ${stampOf(ticket.takenAt)}` }));
    } else {
      actions.append(h("span", { class: "ticket-stamp", text: `${s.takenAt} ${stampOf(ticket.takenAt)} · ${s.doneAt} ${stampOf(ticket.doneAt)}` }));
    }
    actions.append(h("span", { class: "tags-spacer" }));
    actions.append(h("button", { type: "button", class: "btn btn-ghost btn-sm", "data-copy": ticket.id, text: s.copy }));
    card.append(actions);

    if (st !== "waiting") {
      const active = st === "taken";
      card.append(
        h(
          "div",
          { class: "chat-box" },
          h(
            "div",
            { class: "chat-box-head" },
            h("span", { class: "k", text: s.chatTitle }),
            h("span", { class: "chat-note", text: active ? s.chatNoteTaken : s.chatNoteDone })
          ),
          h("div", { class: "chat-thread", "data-thread": ticket.id }),
          h(
            "form",
            { class: "chat-form", "data-chat-form": ticket.id },
            h("input", {
              type: "text",
              maxlength: "500",
              autocomplete: "off",
              "aria-label": s.chatPlaceholder,
              placeholder: active ? s.chatPlaceholder : s.chatPlaceholderDone,
              disabled: !active
            }),
            h("button", { type: "submit", class: "btn btn-ink btn-sm", text: s.chatSend, disabled: !active })
          )
        )
      );
    }
    els.deskBoard.append(card);
  }
}

function renderThreads(tickets) {
  const s = t();
  for (const ticket of tickets) {
    const box = els.deskBoard.querySelector(`.chat-thread[data-thread="${ticket.id}"]`);
    if (!box) continue;
    const msgs = ticket.messages || [];
    const sig = `${state.lang}|${msgs.map((m) => `${m.id}:${m.from}`).join(",")}`;
    if (box.dataset.sig === sig) continue;
    box.dataset.sig = sig;
    box.replaceChildren();
    if (!msgs.length) {
      box.append(h("p", { class: "chat-empty", text: s.chatEmpty }));
      continue;
    }
    for (const m of msgs) {
      box.append(
        h(
          "div",
          { class: `chat-msg ${m.from === "guest" ? "is-guest" : "is-desk"}` },
          h("span", { class: "chat-meta mono", text: `${m.from === "guest" ? s.chatGuestWho : s.deskWho} · ${stampOf(m.time)}` }),
          h("div", { class: "chat-bubble", text: m.text })
        )
      );
    }
    box.scrollTop = box.scrollHeight;
  }
}

function updateElapsed() {
  const s = t();
  const now = Date.now();
  els.deskBoard.querySelectorAll(".ticket.is-waiting .ticket-wait[data-created]").forEach((node) => {
    const created = Date.parse(node.dataset.created);
    if (Number.isNaN(created)) return;
    node.textContent = s.waitingElapsed(formatElapsed(now - created));
  });
}

function updateStats(tickets) {
  const s = t();
  const waiting = tickets.filter((x) => statusOf(x) === "waiting").length;
  const taken = tickets.filter((x) => statusOf(x) === "taken").length;
  const done = tickets.filter((x) => statusOf(x) === "done").length;
  els.waitCount.textContent = String(waiting);
  els.takeCount.textContent = String(taken);
  els.doneCount.textContent = String(done);
  els.boardCount.textContent = s.boardCount(tickets.length);
  document.title = `${waiting ? `(${waiting}) ` : ""}${s.docTitle}`;
  return waiting;
}

function refresh(force) {
  const tickets = loadHandoffs();
  const waitingIds = tickets.filter((x) => statusOf(x) === "waiting").map((x) => x.id);
  updateStats(tickets);
  const sig = tickets.map((x) => `${x.id}:${x.status}:${x.takenAt || ""}:${x.doneAt || ""}`).join("|") + `|${state.lang}`;
  if (force || sig !== state.lastSig) {
    state.lastSig = sig;
    renderBoard(tickets);
  }
  if (state.knownWaiting !== null) {
    const fresh = waitingIds.filter((id) => !state.knownWaiting.has(id));
    if (fresh.length) {
      beep();
      els.statWaiting.classList.remove("is-flash");
      void els.statWaiting.offsetWidth;
      els.statWaiting.classList.add("is-flash");
    }
  }
  state.knownWaiting = new Set(waitingIds);
  renderThreads(tickets);
  updateElapsed();
}

function tick() {
  els.clock.textContent = `${t().clockPrefix} ${stampOf(new Date())}`;
  refresh(false);
}

/* ---------- Actions ---------- */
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

function clearAll() {
  if (!window.confirm(t().clearConfirm)) return;
  try {
    localStorage.removeItem(HANDOFF_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("bg32-updated"));
  showToast(t().cleared);
}

/* ---------- Events ---------- */
document.querySelectorAll(".lang-switch button").forEach((b) => {
  b.addEventListener("click", () => {
    if (b.dataset.lang !== "zh" && b.dataset.lang !== "en") return;
    state.lang = b.dataset.lang;
    applyStatic();
  });
});

els.soundBtn.addEventListener("click", () => {
  state.sound = !state.sound;
  if (state.sound) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch {
      /* ignore */
    }
    beep();
  }
  els.soundBtn.textContent = state.sound ? t().soundOn : t().soundOff;
  els.soundBtn.setAttribute("aria-pressed", state.sound ? "true" : "false");
});

els.clearBtn.addEventListener("click", clearAll);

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
    return;
  }
  const copy = e.target.closest("button[data-copy]");
  if (copy) copyTicket(copy.dataset.copy);
});

els.deskBoard.addEventListener("submit", (e) => {
  const form = e.target.closest("form[data-chat-form]");
  if (!form) return;
  e.preventDefault();
  const id = form.dataset.chatForm;
  const input = form.querySelector("input");
  const text = input.value.trim();
  if (!text) return;
  const list = loadHandoffs();
  const ticket = list.find((x) => x.id === id);
  if (!ticket || ticket.status !== "taken") return;
  const next = appendTicketMessage(ticket, "desk", text, new Date(), (ticket.messages || []).length + 1);
  saveHandoffs(list.map((x) => (x.id === id ? next : x)));
  input.value = "";
  refresh(false);
  input.focus();
});

window.addEventListener("storage", (e) => {
  if (e.key === HANDOFF_KEY || e.key === null) tick();
});
window.addEventListener("bg32-updated", () => tick());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tick();
});

/* ---------- Boot ---------- */
(function boot() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("lang") === "en") state.lang = "en";
  if (window.location.protocol === "file:") els.fileWarn.hidden = false;
  applyStatic();
  setInterval(tick, 1000);
})();
