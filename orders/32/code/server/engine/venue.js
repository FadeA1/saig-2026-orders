import { normalizeObstacles } from './photo.js';

const TAX_RATE = 0.06;
const SEAT_W = 0.48;
const SEAT_D = 0.45;
const SEAT_GAP = 0.1;
const ROW_PITCH = 0.8;
const SIDE_AISLE = 1.2;
const CENTER_AISLE = 1.2;
const FRONT_AISLE = 1.2;

const round = (n, p = 2) => {
  const f = 10 ** p;
  return Math.round(n * f) / f;
};
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const toCents = (n) => Math.round(Number(n) * 100);
const yuan = (cents) => Math.round(cents) / 100;

export function money(n) {
  return `¥${Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function normalizeBrief(raw = {}) {
  const width = clamp(round(Number(raw.width) || 18, 1), 6, 60);
  const depth = clamp(round(Number(raw.depth) || 12, 1), 6, 40);
  return {
    client: String(raw.client || '客户').slice(0, 40),
    venueName: String(raw.venueName || '未命名场地').slice(0, 40),
    width,
    depth,
    ceiling: clamp(round(Number(raw.ceiling) || 4.5, 1), 2.6, 12),
    doors: Number(raw.doors) === 2 ? 2 : 1,
    attendees: Math.round(clamp(Number(raw.attendees) || 80, 10, 500)),
    activity: String(raw.activity || '开幕式').slice(0, 12),
    style: String(raw.style || '克制、少发光').slice(0, 40),
    budget: clamp(Number(raw.budget) || 50000, 5000, 2000000),
    date: String(raw.date || '').slice(0, 24),
    note: String(raw.note || '').slice(0, 200),
    photo: typeof raw.photo === 'string' && raw.photo.startsWith('data:image/') ? raw.photo.slice(0, 2500000) : '',
    photoAnalysis: (() => {
      const pa = raw.photoAnalysis;
      if (!pa || typeof pa !== 'object' || !Array.isArray(pa.obstacles)) return null;
      return {
        summary: String(pa.summary || '').slice(0, 200),
        notes: String(pa.notes || '').slice(0, 400),
        model: String(pa.model || '').slice(0, 40),
        at: String(pa.at || '').slice(0, 30),
        obstacles: normalizeObstacles(pa.obstacles, { width, depth: depth, ceiling: clamp(round(Number(raw.ceiling) || 4.5, 1), 2.6, 12) })
      };
    })()
  };
}

function mkItem(id, rateId, name, x, y, w, d, extra = {}) {
  return {
    id,
    rateId,
    name,
    x: round(x, 2),
    y: round(y, 2),
    w: round(w, 2),
    d: round(d, 2),
    layer: extra.layer || 'floor',
    h: extra.h || 0,
    label: extra.label || name,
    dims: extra.dims || `${Math.round(w * 1000)}×${Math.round(d * 1000)}`,
    hideInPlan: Boolean(extra.hideInPlan),
    count: extra.count || 1,
    ...(extra.shape ? { shape: extra.shape, flat: extra.flat || null, points: extra.points || null, obType: extra.obType || 'other' } : {})
  };
}

export function buildLayout(brief) {
  const W = brief.width;
  const D = brief.depth;
  let stageW = round(clamp(round(W * 0.45, 1), 4, 9), 1);
  const stageD = brief.ceiling >= 5 ? 2.4 : 2;
  let stageX = round((W - stageW) / 2, 2);
  const stageY = 1.2;
  const backdropH = brief.ceiling >= 5 ? 3.4 : clamp(round(brief.ceiling - 1.2, 1), 2.2, 3);

  // 有照片识别出的柱子时，舞台避让：先缩宽度，再左右挪，找一个不压柱的位置；
  // 实在找不到就保留原位，由「现场障碍已避让」自检报冲突。
  const earlyObs = (brief.photoAnalysis && brief.photoAnalysis.obstacles) || [];
  if (earlyObs.length) {
    let found = false;
    for (let w = stageW; w >= 4 && !found; w -= 0.5) {
      // 优先靠近原居中位置（不能一有柱子就跑到最左边去）
      const xs = [];
      for (let x = 0.5; x + w <= W - 0.5; x += 0.1) xs.push(Math.round(x * 10) / 10);
      xs.sort((a, b) => Math.abs(a - (W - w) / 2) - Math.abs(b - (W - w) / 2));
      for (const x of xs) {
        const bx = { x: x - 0.4, y: 0.3, w: w + 0.8, d: 0.6 };
        const stg = { x, y: stageY, w, d: stageD };
        const hit = earlyObs.some((o) => ((stg.x < o.x + o.w + 0.15 && o.x < stg.x + stg.w + 0.15 && stg.y < o.y + o.d + 0.15 && o.y < stg.y + stg.d + 0.15) || (bx.x < o.x + o.w + 0.15 && o.x < bx.x + bx.w + 0.15 && bx.y < o.y + o.d + 0.15 && o.y < bx.y + bx.d + 0.15)));
        if (!hit) { stageW = w; stageX = Math.round(x * 10) / 10; found = true; break; }
      }
    }
  }

  const items = [];
  items.push(mkItem('stage', 'stage', '舞台', stageX, stageY, stageW, stageD, { layer: 'stage', h: 0.4, dims: `${Math.round(stageW * 1000)}×${Math.round(stageD * 1000)}` }));
  items.push(mkItem('stageCarpet', 'stageCarpet', '舞台地毯', stageX + 0.1, stageY + 0.1, stageW - 0.2, stageD - 0.2, { layer: 'mat', hideInPlan: false }));
  items.push(mkItem('backdrop', 'backdrop', '主背景板', stageX - 0.4, 0.3, stageW + 0.8, 0.6, { layer: 'stage', h: backdropH, dims: `${Math.round((stageW + 0.8) * 1000)}×${Math.round(backdropH * 1000)}` }));
  items.push(mkItem('podium', 'podium', '讲台', stageX + stageW - 1.4, stageY + 0.5, 0.6, 0.45, { layer: 'stage', h: 1.1 }));

  const trussY = 0.3;
  items.push(mkItem('trussL', 'truss', '灯光桁架', stageX - 0.75, trussY, 0.5, 0.5, { layer: 'air', h: 4.2, dims: '500×500' }));
  items.push(mkItem('trussR', 'truss', '灯光桁架', stageX + stageW + 0.25, trussY, 0.5, 0.5, { layer: 'air', h: 4.2, dims: '500×500' }));

  const firstY = round(stageY + stageD + FRONT_AISLE, 2);
  const usableW = W - 2 * SIDE_AISLE - CENTER_AISLE;
  const perBlock = Math.max(2, Math.floor(usableW / 2 / (SEAT_W + SEAT_GAP)));
  const rowsFit = Math.max(1, Math.floor((D - 1.3 - firstY) / ROW_PITCH));
  const capacity = rowsFit * perBlock * 2;
  const seatCount = Math.min(brief.attendees, capacity);

  const seats = [];
  let placed = 0;
  const leftX = SIDE_AISLE;
  // 真正一排座位的宽度（最后一列没有留间隙）。左右两区按墙边等距对齐，
  // 中间通道宽度由两侧座位实际边缘算出来，不能再拿常量 1.2 去铺地毯，否则会压到第一列椅子。
  const blockSpan = round(perBlock * (SEAT_W + SEAT_GAP) - SEAT_GAP, 2);
  const leftEnd = round(leftX + blockSpan, 2);
  const rightX = round(W - SIDE_AISLE - blockSpan, 2);
  const centerGap = round(rightX - leftEnd, 2);
  for (let r = 0; r < rowsFit && placed < capacity; r += 1) {
    const y = round(firstY + r * ROW_PITCH, 2);
    const inRow = Math.min(perBlock * 2, capacity - placed);
    const leftCount = Math.ceil(inRow / 2);
    const rightCount = inRow - leftCount;
    for (let i = 0; i < leftCount; i += 1) {
      seats.push(mkItem(`sL${r}_${i}`, 'chair', '椅', leftX + i * (SEAT_W + SEAT_GAP), y, SEAT_W, SEAT_D, { h: 0.9, hideInPlan: true }));
    }
    for (let i = 0; i < rightCount; i += 1) {
      seats.push(mkItem(`sR${r}_${i}`, 'chair', '椅', rightX + i * (SEAT_W + SEAT_GAP), y, SEAT_W, SEAT_D, { h: 0.9, hideInPlan: true }));
    }
    placed += inRow;
  }

  const sofas = brief.attendees >= 120
    ? [
        mkItem('sofaL', 'sofa', '贵宾沙发', SIDE_AISLE, firstY - 1.05, 0.9, 0.8, { h: 0.8 }),
        mkItem('sofaR', 'sofa', '贵宾沙发', W - SIDE_AISLE - 0.9, firstY - 1.05, 0.9, 0.8, { h: 0.8 })
      ]
    : [];

  items.push(mkItem('desk', 'desk', '签到台', 1, D - 1.9, 1.8, 0.6, { h: 0.75 }));
  items.push(mkItem('signDoor', 'sign', '指引牌', W / 2 - 2.9, D - 1.15, 0.6, 0.35, { h: 1.6 }));
  items.push(mkItem('signSide', 'sign', '指引牌', 0.32, D / 2, 0.6, 0.35, { h: 1.6 }));
  items.push(mkItem('flowerL', 'flower', '前台花艺', stageX - 0.85, stageY + 0.2, 0.5, 0.5, { h: 1.2 }));
  items.push(mkItem('flowerR', 'flower', '前台花艺', stageX + stageW + 0.35, stageY + 0.2, 0.5, 0.5, { h: 1.2 }));
  items.push(mkItem('photo', 'photo', '摄影位', W - 2.2, D - 2, 1, 1, { h: 1.1 }));
  items.push(mkItem('aisleCarpet', 'aisleCarpet', '通道地毯', leftEnd, firstY - 0.9, centerGap, D - 1.2 - (firstY - 0.9), { layer: 'mat' }));

  // ---- 现场照片识别出的固定障碍（柱子等）：参与避让，不再按“空场地”硬排 ----
  const obSpecs = (brief.photoAnalysis && brief.photoAnalysis.obstacles) || [];
  const obstacles = obSpecs.map((o, idx) => mkItem('ob' + (idx + 1), 'obstacle', o.label || '现场障碍', o.x, o.y, o.w, o.d, {
    layer: 'obstacle', h: o.h || 3, dims: `${Math.round(o.w * 1000)}×${Math.round(o.d * 1000)}`, confidence: o.confidence,
    shape: o.shape || 'rect', flat: o.flat || null, points: o.points || null, obType: o.type || 'other'
  }));
  const hitsObstacle = (a, b, pad = 0.06) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.d + pad && b.y < a.y + a.d + pad;
  // 被柱子压住的椅子直接撤掉（不排这座）；再从未被挡的候选位里补回要摆的座位数
  const seatsFree = seats.filter((c) => !obstacles.some((o) => hitsObstacle(c, o)));
  const seatsFinal = seatsFree.slice(0, seatCount);
  const removedSeats = seatCount - seatsFinal.length;
  const capacityAfter = seatsFree.length;
  // 会被柱子压到的活动件（签到台/指引牌/花艺/沙发/摄影位）尝试挪开，挪不开就记冲突
  const movable = ['desk', 'sign', 'flower', 'photo', 'sofa'];
  const conflicts = [];
  for (const it of items) {
    if (!movable.includes(it.rateId)) continue;
    if (!obstacles.some((o) => hitsObstacle(it, o))) continue;
    const tries = [
      { dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }
    ];
    let moved = false;
    for (const t of tries) {
      let nx = it.x, ny = it.y;
      for (let k = 0; k < 30; k += 1) {
        nx += t.dx * 0.1; ny += t.dy * 0.1;
        if (nx < 0.05 || ny < 0.05 || nx + it.w > W - 0.05 || ny + it.d > D - 0.05) break;
        const probe = { ...it, x: nx, y: ny };
        if (!obstacles.some((o) => hitsObstacle(probe, o)) && !seatsFinal.some((c) => hitsObstacle(probe, c, 0.02))) { it.x = round(nx, 2); it.y = round(ny, 2); moved = true; break; }
      }
      if (moved) break;
    }
    if (!moved) conflicts.push(it.name);
  }
  // 舞台/背景板这类大件挪不了：如实记冲突，让自检报出来
  for (const it of items) {
    if (movable.includes(it.rateId)) continue;
    if (it.layer === 'mat' || it.layer === 'air') continue;
    if (obstacles.some((o) => hitsObstacle(it, o))) conflicts.push(it.name);
  }

  const layout = {
    room: { w: W, d: D, ceiling: brief.ceiling },
    stage: { x: stageX, y: stageY, w: stageW, d: stageD, h: 0.4 },
    backdrop: { x: stageX - 0.4, y: 0.3, w: stageW + 0.8, d: 0.6, h: backdropH },
    firstY,
    seats: { count: seatsFinal.length, capacity: capacityAfter, rows: Math.max(1, Math.ceil(seatsFinal.length / (perBlock * 2))), perBlock, removed: removedSeats },
    obstacles: { count: obstacles.length, items: obstacles.map((o) => ({ id: o.id, label: o.label, type: o.obType || 'other', shape: o.shape || 'rect', flat: o.flat || null, points: o.points || null, x: o.x, y: o.y, w: o.w, d: o.d, h: o.h })), conflicts: [...new Set(conflicts)] },
    items: [...items, ...obstacles, ...seatsFinal, ...sofas],
    door: { x: round(W / 2 - 1.2, 2), y: D, w: 2.4 },
    aisle: { side: SIDE_AISLE, center: centerGap, front: FRONT_AISLE }
  };
  layout.bom = buildBom(layout, brief);
  return layout;
}

const BOM_RULES = {
  backdrop: (it) => ({ qty: round(it.w * it.h, 2), spec: `${Math.round(it.w * 1000)}×${Math.round(it.h * 1000)}mm 桁架+喷绘` }),
  stage: (it) => ({ qty: round(it.w * it.d, 2), spec: `${Math.round(it.w * 1000)}×${Math.round(it.d * 1000)}mm，高 400mm` }),
  stageCarpet: (it) => ({ qty: round(it.w * it.d, 2), spec: `${Math.round(it.w * 1000)}×${Math.round(it.d * 1000)}mm` }),
  aisleCarpet: (it) => ({ qty: round(it.w * it.d, 2), spec: `宽 ${Math.round(it.w * 1000)}mm，长 ${Math.round(it.d * 1000)}mm` }),
  chair: () => ({ qty: 1, spec: '500×450×900mm，白套' }),
  seatNoop: () => null
};

export function buildBom(layout, brief) {
  const lines = new Map();
  const add = (rateId, qty, spec, note) => {
    if (!qty) return;
    const line = lines.get(rateId) || { rateId, qty: 0, spec, note };
    line.qty = round(line.qty + qty, 2);
    lines.set(rateId, line);
  };

  const floorItems = layout.items.filter((i) => i.rateId !== 'chair');
  for (const it of floorItems) {
    const rule = BOM_RULES[it.rateId];
    if (rule) {
      const out = rule(it);
      if (out) add(it.rateId, out.qty, out.spec, it.name);
    }
  }
  add('chair', layout.seats.count, '500×450×900mm，白套', '培训椅');
  add('truss', 1, `跨度 ${layout.stage.w}m，含配重`, '灯光桁架');
  add('light', Math.max(4, Math.round(layout.stage.w / 1.5)), '54×3W，含线材', 'LED 染色灯');
  add('sound', 1, '12 寸 ×2 + 调音台', '全频音响');
  add('labor', 4, '4 人 × 1 天', '搭建人工');
  add('truck', 1, '往返 1 趟', '运输');
  add('design', 1, '含点位图、效果图、清单、报价', '方案与出图');

  return [...lines.values()].map((l) => ({ ...l }));
}

export function buildQuote(bom, rates, { taxRate = TAX_RATE } = {}) {
  const byId = new Map(rates.map((r) => [r.id, r]));
  const lines = bom.map((l) => {
    const rate = byId.get(l.rateId);
    const unitPrice = rate ? Number(rate.price) : 0;
    const amount = round(toCents(unitPrice) * l.qty / 100, 2);
    return {
      rateId: l.rateId,
      group: rate ? rate.group : '其他',
      name: rate ? rate.name : l.rateId,
      spec: l.spec,
      unit: rate ? rate.unit : '项',
      qty: l.qty,
      unitPrice,
      amount
    };
  }).filter((l) => l.qty > 0);

  const subtotal = lines.reduce((s, l) => s + toCents(l.amount), 0) / 100;
  const tax = round(subtotal * taxRate, 2);
  const total = round(subtotal + tax, 2);
  const groups = ['搭建', '家具', '物料', '设备', '执行']
    .map((g) => ({ group: g, amount: round(lines.filter((l) => l.group === g).reduce((s, l) => s + l.amount, 0), 2) }))
    .filter((g) => g.amount > 0);

  return { lines, groups, subtotal, taxRate, tax, total };
}

function overlap(a, b, pad = 0.02) {
  return a.x + a.w - pad > b.x && b.x + b.w - pad > a.x && a.y + a.d - pad > b.y && b.y + b.d - pad > a.y;
}

export function checkLayout(layout, brief, quote) {
  const W = brief.width;
  const D = brief.depth;
  const items = layout.items;
  const checks = [];

  const outside = items.filter((i) => i.x < -0.01 || i.y < -0.01 || i.x + i.w > W + 0.01 || i.y + i.d > D + 0.01);
  checks.push({
    key: 'inside',
    label: '所有点位落在场地内',
    ok: outside.length === 0,
    detail: outside.length ? `越界：${outside.map((i) => i.name).join('、')}` : `${items.length} 个点位全部在 ${W}×${D}m 范围内`
  });

  const solid = items.filter((i) => i.layer === 'floor');
  const hits = [];
  for (let i = 0; i < solid.length; i += 1) {
    for (let j = i + 1; j < solid.length; j += 1) {
      if (overlap(solid[i], solid[j])) hits.push(`${solid[i].name}×${solid[j].name}`);
    }
  }
  checks.push({
    key: 'overlap',
    label: '点位之间不压叠',
    ok: hits.length === 0,
    detail: hits.length ? `重叠 ${hits.length} 处：${hits.slice(0, 4).join('，')}` : '逐对核对，无重叠'
  });

  checks.push({
    key: 'aisle',
    label: '主通道不小于 1.2m',
    ok: layout.aisle.center >= 1.2 && layout.aisle.side >= 1.2 && layout.aisle.front >= 1.2,
    detail: `中通道 ${layout.aisle.center}m，侧通道 ${layout.aisle.side}m，台前 ${layout.aisle.front}m`
  });

  checks.push({
    key: 'seats',
    label: '座位数够坐',
    ok: layout.seats.capacity >= brief.attendees,
    detail: `场地最多 ${layout.seats.capacity} 座，本次排 ${layout.seats.count} 座，报名 ${brief.attendees} 人`
  });

  // 通道地毯是 mat 层，之前的“压叠”自检只查 floor 层，结果地毯压住第一列椅子也一路绿灯。
  const aisleCarpet = items.find((i) => i.id === 'aisleCarpet');
  const aisleBlocked = aisleCarpet
    ? items.filter((i) => i !== aisleCarpet && i.rateId !== 'chair' && i.layer !== 'mat' && i.layer !== 'air' && overlap(i, aisleCarpet, 0))
    : [];
  const chairOnAisle = aisleCarpet
    ? items.filter((i) => i.rateId === 'chair' && overlap(i, aisleCarpet, 0.001)).length
    : 0;
  checks.push({
    key: 'aisleClear',
    label: '通道与座席不压叠',
    ok: aisleBlocked.length === 0 && chairOnAisle === 0,
    detail: chairOnAisle
      ? `${chairOnAisle} 把座椅压进 ${layout.aisle.center}m 中通道`
      : aisleBlocked.length
        ? `通道被 ${aisleBlocked.map((i) => i.name).join('、')} 占用`
        : `通道地毯 ${layout.aisle.center}m 宽，两侧座椅边线无压叠`
  });

  const needH = round(layout.backdrop.h + 0.6, 2);
  checks.push({
    key: 'height',
    label: '层高够挂背景板',
    ok: brief.ceiling >= needH,
    detail: `背景板 ${layout.backdrop.h}m + 桁架余量 0.6m，需要 ${needH}m；现场 ${brief.ceiling}m`
  });

  const doorRect = { x: W / 2 - 1.5, y: D - 1.8, w: 3, d: 1.8 };
  const blocked = solid.filter((i) => i.layer !== 'air' && overlap(i, doorRect, 0)).map((i) => i.name);
  checks.push({
    key: 'door',
    label: '门口 3×1.8m 净空',
    ok: blocked.length === 0,
    detail: blocked.length ? `挡住：${blocked.join('、')}` : '门口净空，撤场和疏散不受阻'
  });

  const over = round(quote.total - brief.budget, 2);
  checks.push({
    key: 'budget',
    label: '不超预算',
    ok: over <= 0,
    detail: over > 0 ? `超预算 ${money(over)}（报价 ${money(quote.total)} / 预算 ${money(brief.budget)}）` : `报价 ${money(quote.total)}，预算内余 ${money(-over)}`
  });

  // 现场照片识别出的固定障碍：它们要真的被图上画出来、并且不与座椅/活动件压叠
  const obsItems = items.filter((i) => i.rateId === 'obstacle');
  if (obsItems.length) {
    const chairHits = items.filter((i) => i.rateId === 'chair' && obsItems.some((o) => overlap(i, o, 0.001)));
    const conflictNames = [...new Set((layout.obstacles && layout.obstacles.conflicts) || [])];
    checks.push({
      key: 'obstacles',
      label: '现场障碍已避让',
      ok: chairHits.length === 0 && conflictNames.length === 0,
      detail: chairHits.length || conflictNames.length
        ? `还有冲突：${[...new Set([...(chairHits.length ? ['座椅被柱压住'] : []), ...conflictNames])].join('、')}`
        : `${obsItems.length} 处现场障碍（照片识别，待复尺）已画入图并参与避让；撤掉 ${layout.seats.removed || 0} 个压柱座位`
    });
  }

  return checks;
}

export function buildPlanDoc({ brief, layout, quote }) {
  const area = round(brief.width * brief.depth, 1);
  const perPerson = brief.attendees ? round(area / brief.attendees, 2) : 0;
  const stageArea = round(layout.stage.w * layout.stage.d, 1);
  const aisleLen = round(brief.depth - layout.firstY, 1);
  return {
    summary: `${brief.venueName} 净尺寸 ${brief.width}×${brief.depth}m（${area}㎡，层高 ${brief.ceiling}m），按 ${brief.attendees} 人、${brief.activity}、${brief.style} 布置。舞台 ${layout.stage.w}×${layout.stage.d}m 靠主墙，背景板 ${Math.round(layout.backdrop.w * 1000)}×${Math.round(layout.backdrop.h * 1000)}mm；坐席 ${layout.seats.count} 座分两区，中间 ${layout.aisle.center}m 通道直通门口；${brief.activity === '开幕式' ? '入口右侧留签到与合影位，后场留摄影位' : '入口左侧签到，动线沿墙走，不穿过坐席'}。人均 ${perPerson}㎡。`,
    ideas: [
      `舞台占主墙 ${Math.round((layout.stage.w / brief.width) * 100)}%，两侧各留 ${round((brief.width - layout.stage.w) / 2, 1)}m 侧区，领导上下台不用跨线。`,
      `背景板 ${layout.backdrop.h}m 高，上方留 ${round(brief.ceiling - layout.backdrop.h, 1)}m 给桁架和灯，层高不浪费。`,
      `坐席两区、中通道 ${layout.aisle.center}m，${aisleLen}m 长，最后排查人能从侧面走，不打断台上。`
    ],
    flow: `入口 → 签到台（1.8m 长，靠门 ${round(brief.depth - (brief.depth - 1.9), 1)}m 内）→ 指引牌 → 沿侧通道入座 → 台前 ${layout.aisle.front}m 净空用于合影 → 散场走中通道原路返回。通道地毯 ${layout.items.find((i) => i.id === 'aisleCarpet')?.w || 1.2}m 宽，与中通道同宽。`,
    schedule: [
      ['T-1 20:00', '物料进场、桁架起架', '蜂鸟创意施工组 4 人'],
      ['当天 07:30', '灯光音响调试、背景板对位', '技术 1 人 + 施工 2 人'],
      ['当天 08:30', '按点位图复尺，贴地标', '项目经理 1 人'],
      ['当天 09:00', '签到台、指引牌、花艺到位', '执行 2 人'],
      ['当天 09:30', '签到开始', '签到 2 人'],
      ['当天 12:00', '撤场，物料清点', '施工 4 人']
    ],
    risks: [
      `层高 ${brief.ceiling}m：背景板加桁架共 ${round(layout.backdrop.h + 0.6, 2)}m，起架时要用低架，别按 6m 场地的高架方案做。`,
      '门口净宽 2.4m：桁架最长件 3m，进场需拆装或走货梯，提前和场地方确认货梯尺寸。'
    ],
    todo: [
      `确认主背景板文字与 logo 文件（现按 ${Math.round(layout.backdrop.w * 1000)}×${Math.round(layout.backdrop.h * 1000)}mm 出图，改尺寸会动报价）。`,
      `确认 ${brief.attendees} 人是否含工作人员；不含的话座位要加 ${Math.round(brief.attendees * 0.1)} 座，椅子单价 18 元/把。`,
      '确认现场电源位置与容量（灯光 6 台 + 音响 1 套，约 4kW），我们按就近取电报价，不含配电箱。'
    ]
  };
}

// ---------- 出图 ----------

const CAT_COLOR = {
  搭建: { fill: '#d9b48f', stroke: '#8c5a2b', text: '#3a2410' },
  家具: { fill: '#9db6a4', stroke: '#3f5b4e', text: '#1f2f27' },
  物料: { fill: '#e3c98c', stroke: '#8a6a20', text: '#3d2f0c' },
  设备: { fill: '#c9c2b4', stroke: '#4a463f', text: '#26231f' },
  执行: { fill: '#d8cdb8', stroke: '#6f6553', text: '#2a2622' }
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

﻿export function svgFloorPlan({ brief, layout, quote }) {
  const W = brief.width;
  const D = brief.depth;
  const width = 1600;
  const height = 1120;
  const px = Math.min(1000 / W, 700 / D, 56);
  const padL = 140;
  const padT = 180;
  const X = (m) => round(padL + m * px, 2);
  const Y = (m) => round(padT + m * px, 2);
  const planW = round(W * px, 2);
  const planH = round(D * px, 2);
  const INK = '#1f1c16';
  const ACCENT = '#b3432a';
  const SOFT = '#6b6357';
  const mm = (v) => Math.round(Number(v) * 1000);
  const byRate = new Map(quote.lines.map((l) => [l.rateId, l]));
  const pod = layout.items.find((i) => i.id === 'podium');
  const trusses = layout.items.filter((i) => i.rateId === 'truss');
  const signs = layout.items.filter((i) => i.rateId === 'sign');
  const flowers = layout.items.filter((i) => i.rateId === 'flower');
  const sofas = layout.items.filter((i) => i.rateId === 'sofa');
  const st = layout.stage;
  const bd = layout.backdrop;

  // 编号点位表：与物料清单同一组对象，编号同时画在图里
  const rows = [];
  const put = (rateId, name, size, qty) => rows.push({ n: rows.length + 1, rateId, name: qty && qty > 1 ? `${name} ×${qty}` : name, size });
  put('stage', '舞台', `${mm(st.w)}×${mm(st.d)}×400`);
  put('backdrop', '主背景板', `${mm(bd.w)}×${mm(bd.h)}`);
  put('podium', '讲台', pod ? `${mm(pod.w)}×${mm(pod.d)}×${mm(pod.h)}` : '—');
  put('truss', '灯光桁架', trusses.length ? `${mm(trusses[0].w)}×${mm(trusses[0].d)}×${mm(trusses[0].h)}` : '—', trusses.length);
  const addSingle = (id, rateId, name) => {
    const it = layout.items.find((i) => i.id === id);
    if (it) put(rateId || id, name, `${mm(it.w)}×${mm(it.d)}×${mm(it.h || 0)}`);
  };
  addSingle('desk', 'desk', '签到台');
  put('sign', '指引牌', signs.length ? `${mm(signs[0].w)}×${mm(signs[0].d)}×${mm(signs[0].h)}` : '—', signs.length);
  put('flower', '前台花艺', flowers.length ? `${mm(flowers[0].w)}×${mm(flowers[0].d)}×${mm(flowers[0].h)}` : '—', flowers.length);
  addSingle('photo', 'photo', '摄影位');
  if (sofas.length) put('sofa', '贵宾沙发', `${mm(sofas[0].w)}×${mm(sofas[0].d)}×${mm(sofas[0].h)}`, sofas.length);
  const sc = layout.items.find((i) => i.rateId === 'stageCarpet');
  const ac = layout.items.find((i) => i.rateId === 'aisleCarpet');
  if (sc) put('stageCarpet', '舞台地毯', `${mm(sc.w)}×${mm(sc.d)}`);
  if (ac) put('aisleCarpet', '通道地毯', `${mm(ac.w)}×${mm(ac.d)}`);
  put('chair', '观众座椅', `${mm(SEAT_W)}×${mm(SEAT_D)}×900`, layout.seats.count);
  const numOfRate = new Map(rows.map((r) => [r.rateId, r.n]));

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Inter, 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif">`);
  parts.push(`<rect width="${width}" height="${height}" fill="#faf8f2"/>`);

  // 标题
  parts.push(`<text x="60" y="58" font-size="28" font-weight="700" fill="${INK}">${esc(brief.venueName)} · 点位图 · 示意</text>`);
  parts.push(`<text x="60" y="86" font-size="14" fill="${SOFT}">${esc(brief.activity)} ｜ ${brief.attendees} 人 ｜ ${W.toFixed(1)} × ${D.toFixed(1)} m ｜ 层高 ${brief.ceiling.toFixed(1)} m ｜ 单位：mm</text>`);
  parts.push(`<text x="1540" y="58" font-size="13" fill="${SOFT}" text-anchor="end">${esc(brief.client)}</text>`);
  parts.push(`<text x="1540" y="82" font-size="12" fill="${SOFT}" text-anchor="end">方案示意 · 非施工图</text>`);

  // 网格
  parts.push('<g stroke="#e6dfd0" stroke-width="0.7">');
  for (let m = 1; m < W; m += 1) parts.push(`<line x1="${X(m)}" y1="${Y(0)}" x2="${X(m)}" y2="${Y(D)}"/>`);
  for (let m = 1; m < D; m += 1) parts.push(`<line x1="${X(0)}" y1="${Y(m)}" x2="${X(W)}" y2="${Y(m)}"/>`);
  parts.push('</g>');
  parts.push('<g stroke="#cfc5b2" stroke-width="0.9">');
  for (let m = 5; m < W; m += 5) parts.push(`<line x1="${X(m)}" y1="${Y(0)}" x2="${X(m)}" y2="${Y(D)}"/>`);
  for (let m = 5; m < D; m += 5) parts.push(`<line x1="${X(0)}" y1="${Y(m)}" x2="${X(W)}" y2="${Y(m)}"/>`);
  parts.push('</g>');

  // 地面与墙
  parts.push(`<rect x="${X(0)}" y="${Y(0)}" width="${planW}" height="${planH}" fill="#ffffff" stroke="${INK}" stroke-width="4"/>`);
  parts.push(`<rect x="${X(0) + 7}" y="${Y(0) + 7}" width="${planW - 14}" height="${planH - 14}" fill="none" stroke="${INK}" stroke-width="0.8" opacity="0.35"/>`);

  // 门洞 + 双开门示意
  const door = layout.door;
  parts.push(`<rect x="${X(door.x)}" y="${Y(D) - 5}" width="${door.w * px}" height="9" fill="#faf8f2"/>`);
  const leaf = (door.w * px) / 2;
  parts.push(`<g fill="none" stroke="${ACCENT}" stroke-width="1.3" stroke-dasharray="4 3"><path d="M ${X(door.x)} ${Y(D)} A ${leaf} ${leaf} 0 0 1 ${X(door.x) + leaf} ${Y(D) - leaf}"/><path d="M ${X(door.x) + leaf * 2} ${Y(D)} A ${leaf} ${leaf} 0 0 0 ${X(door.x) + leaf} ${Y(D) - leaf}"/></g>`);
  parts.push(`<text x="${X(door.x + door.w / 2)}" y="${Y(D) + 34}" font-size="13" font-weight="600" fill="${ACCENT}" text-anchor="middle">入口 2400mm</text>`);

  // 地毯（先画）
  const drawOrder = ['mat', 'floor', 'stage', 'air'];
  for (const layer of drawOrder) {
    for (const it of layout.items.filter((i) => i.layer === layer && !i.hideInPlan)) {
      const line = byRate.get(it.rateId);
      const color = CAT_COLOR[line ? line.group : '物料'] || CAT_COLOR.物料;
      const isStage = it.rateId === 'stage';
      const isBackdrop = it.rateId === 'backdrop';
      const opacity = layer === 'mat' ? 0.45 : layer === 'air' ? 0.9 : 1;
      parts.push(`<rect x="${X(it.x)}" y="${Y(it.y)}" width="${Math.max(2, it.w * px)}" height="${Math.max(2, it.d * px)}" fill="${color.fill}" fill-opacity="${opacity}" stroke="${color.stroke}" stroke-width="${isBackdrop ? 2 : 1.2}" rx="1.5" ${isBackdrop ? 'stroke-dasharray="7 3"' : ''}/>`);
      if (layer !== 'mat') {
        const n = numOfRate.get(it.rateId) || '';
        const cx = X(it.x + it.w / 2);
        const cy = Y(it.y + it.d / 2);
        const label = isStage ? `舞台 ${st.w.toFixed(1)}m × ${st.d.toFixed(1)}m` : isBackdrop ? '主背景板' : it.rateId === 'desk' ? '签到台' : '';
        const big = Boolean(label);
        if (big) {
          parts.push(`<text x="${cx}" y="${cy + (isStage ? 10 : 2.5)}" font-size="${isStage ? 16 : 11.5}" font-weight="${isStage ? 700 : 500}" fill="${color.text}" text-anchor="middle">${esc(label)}</text>`);
        }
        if (n !== '') {
          const nx = big ? X(it.x) + 13 : cx;
          const ny = big ? Y(it.y) + 13 : cy;
          const r = big ? 8.5 : Math.min(8.5, Math.max(6, Math.min(it.w * px, it.d * px) / 2 - 1));
          parts.push(`<circle cx="${nx}" cy="${ny}" r="${r}" fill="#fffdf8" stroke="${INK}" stroke-width="1"/>`);
          parts.push(`<text x="${nx}" y="${ny + r * 0.38}" font-size="${Math.max(8, r * 1.22)}" font-weight="700" fill="${INK}" text-anchor="middle">${n}</text>`);
        }
      }
    }
  }

  // 现场障碍物（来自实景照片识别）：柱子、楼梯、拐角、半圆形结构等固定件，红斜线填充，桌椅要避开
  const obstaclesFP = layout.items.filter((i) => i.rateId === 'obstacle');
  if (obstaclesFP.length) {
    parts.push('<g class="obstacles">');
    for (const ob of obstaclesFP) {
      const ow = Math.max(4, ob.w * px), oh = Math.max(4, ob.d * px);
      const oxx = X(ob.x), oyy = Y(ob.y);
      const cx = X(ob.x + ob.w / 2), cy = Y(ob.y + ob.d / 2);
      const fill = '#b3432a';
      if (ob.shape === 'poly' && Array.isArray(ob.points) && ob.points.length >= 3) {
        parts.push(`<polygon points="${ob.points.map(([ax, ay]) => `${X(ax)},${Y(ay)}`).join(' ')}" fill="${fill}" fill-opacity="0.85" stroke="#5d2215" stroke-width="1.6" stroke-linejoin="round"/>`);
        const ccx = ob.points.reduce((a, q) => a + q[0], 0) / ob.points.length;
        const ccy = ob.points.reduce((a, q) => a + q[1], 0) / ob.points.length;
        parts.push(`<line x1="${X(ccx - ob.w * 0.2)}" y1="${Y(ccy)}" x2="${X(ccx + ob.w * 0.2)}" y2="${Y(ccy)}" stroke="#fff5ec" stroke-width="1.4"/>`);
        parts.push(`<line x1="${X(ccx)}" y1="${Y(ccy - ob.d * 0.2)}" x2="${X(ccx)}" y2="${Y(ccy + ob.d * 0.2)}" stroke="#fff5ec" stroke-width="1.4"/>`);
      } else if (ob.shape === 'circle') {
        const rad = Math.max(3, Math.min(ow, oh) / 2);
        parts.push(`<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}" fill-opacity="0.85" stroke="#5d2215" stroke-width="1.6"/>`);
        parts.push(`<line x1="${cx - rad * 0.6}" y1="${cy}" x2="${cx + rad * 0.6}" y2="${cy}" stroke="#fff5ec" stroke-width="1.2"/>`);
        parts.push(`<line x1="${cx}" y1="${cy - rad * 0.6}" x2="${cx}" y2="${cy + rad * 0.6}" stroke="#fff5ec" stroke-width="1.2"/>`);
      } else if (ob.shape === 'semicircle') {
        const rx = ow / 2, ry = oh;
        const flat = ob.flat || 'bottom';
        // 弧边朝向：flat=bottom 时直边在下方，半圆向上凸起；其它同理。
        let dpath;
        if (flat === 'top') dpath = `M ${oxx} ${oyy} L ${oxx + ow} ${oyy} A ${rx} ${ry} 0 0 0 ${oxx} ${oyy} Z`;
        else if (flat === 'left') dpath = `M ${oxx} ${oyy} L ${oxx} ${oyy + oh} A ${ow} ${ry} 0 0 0 ${oxx} ${oyy} Z`;
        else if (flat === 'right') dpath = `M ${oxx + ow} ${oyy} L ${oxx + ow} ${oyy + oh} A ${ow} ${ry} 0 0 1 ${oxx + ow} ${oyy} Z`;
        else dpath = `M ${oxx} ${oyy + oh} L ${oxx + ow} ${oyy + oh} A ${rx} ${ry} 0 0 1 ${oxx} ${oyy + oh} Z`;
        parts.push(`<path d="${dpath}" fill="${fill}" fill-opacity="0.85" stroke="#5d2215" stroke-width="1.6"/>`);
        parts.push(`<line x1="${cx}" y1="${oyy + oh * 0.2}" x2="${cx}" y2="${oyy + oh * 0.8}" stroke="#fff5ec" stroke-width="1.2"/>`);
        parts.push(`<line x1="${oxx + ow * 0.22}" y1="${oyy + oh * 0.5}" x2="${oxx + ow * 0.78}" y2="${oyy + oh * 0.5}" stroke="#fff5ec" stroke-width="1.2"/>`);
      } else {
        parts.push(`<rect x="${oxx}" y="${oyy}" width="${ow}" height="${oh}" fill="${fill}" fill-opacity="0.85" stroke="#5d2215" stroke-width="1.6" rx="1.5"/>`);
        parts.push(`<line x1="${oxx}" y1="${oyy}" x2="${oxx + ow}" y2="${oyy + oh}" stroke="#fff5ec" stroke-width="1.2"/>`);
        parts.push(`<line x1="${oxx + ow}" y1="${oyy}" x2="${oxx}" y2="${oyy + oh}" stroke="#fff5ec" stroke-width="1.2"/>`);
      }
    }
    parts.push('</g>');
  }

  // 坐席
  const chairs = layout.items.filter((i) => i.rateId === 'chair');
  parts.push(`<g fill="${CAT_COLOR.家具.fill}" stroke="${CAT_COLOR.家具.stroke}" stroke-width="0.55">`);
  for (const c of chairs) parts.push(`<rect x="${X(c.x)}" y="${Y(c.y)}" width="${SEAT_W * px}" height="${SEAT_D * px}" rx="1"/>`);
  parts.push('</g>');
  // 分区文字
  const seatBottom = layout.firstY + layout.seats.rows * ROW_PITCH;
  parts.push(`<text x="${X(0)}" y="${Y(D) + 60}" font-size="12" fill="${SOFT}">观众席 ${layout.seats.count} 座 / ${layout.seats.rows} 排 · 左右分区（${layout.seats.perBlock} 座/排/区）</text>`);

  // 顶部尺寸链
  const ty1 = Y(0) - 62;
  parts.push(`<g stroke="${INK}" stroke-width="1" fill="none"><line x1="${X(0)}" y1="${ty1}" x2="${X(W)}" y2="${ty1}"/><line x1="${X(0)}" y1="${ty1 - 5}" x2="${X(0)}" y2="${ty1 + 5}"/><line x1="${X(W)}" y1="${ty1 - 5}" x2="${X(W)}" y2="${ty1 + 5}"/></g>`);
  parts.push(`<text x="${X(W / 2)}" y="${ty1 - 7}" font-size="13" font-weight="600" fill="${INK}" text-anchor="middle">场地净宽 ${W.toFixed(1)}m</text>`);
  const ty2 = Y(0) - 30;
  const stops = [0, st.x, st.x + st.w, W];
  parts.push(`<g stroke="${INK}" stroke-width="0.9" fill="none">`);
  for (let i = 0; i < stops.length; i += 1) parts.push(`<line x1="${X(stops[i])}" y1="${ty2 - 5}" x2="${X(stops[i])}" y2="${ty2 + 5}"/>`);
  for (let i = 0; i < stops.length - 1; i += 1) parts.push(`<line x1="${X(stops[i])}" y1="${ty2}" x2="${X(stops[i + 1])}" y2="${ty2}"/>`);
  parts.push('</g>');
  for (let i = 0; i < stops.length - 1; i += 1) {
    parts.push(`<text x="${X((stops[i] + stops[i + 1]) / 2)}" y="${ty2 - 6}" font-size="11.5" fill="${INK}" text-anchor="middle">${(stops[i + 1] - stops[i]).toFixed(1)}m</text>`);
  }

  // 左侧尺寸链
  const lx1 = X(0) - 80;
  parts.push(`<g stroke="${INK}" stroke-width="1" fill="none"><line x1="${lx1}" y1="${Y(0)}" x2="${lx1}" y2="${Y(D)}"/><line x1="${lx1 - 5}" y1="${Y(0)}" x2="${lx1 + 5}" y2="${Y(0)}"/><line x1="${lx1 - 5}" y1="${Y(D)}" x2="${lx1 + 5}" y2="${Y(D)}"/></g>`);
  parts.push(`<text x="${lx1 - 10}" y="${Y(D / 2)}" font-size="13" font-weight="600" fill="${INK}" text-anchor="middle" transform="rotate(-90 ${lx1 - 10} ${Y(D / 2)})">场地净深 ${D.toFixed(1)}m</text>`);
  const lx2 = X(0) - 34;
  const ys = [0, st.y, st.y + st.d, layout.firstY, seatBottom, D];
  parts.push(`<g stroke="${INK}" stroke-width="0.9" fill="none">`);
  for (const y of ys) parts.push(`<line x1="${lx2 - 5}" y1="${Y(y)}" x2="${lx2 + 5}" y2="${Y(y)}"/>`);
  for (let i = 0; i < ys.length - 1; i += 1) parts.push(`<line x1="${lx2}" y1="${Y(ys[i])}" x2="${lx2}" y2="${Y(ys[i + 1])}"/>`);
  parts.push('</g>');
  for (let i = 0; i < ys.length - 1; i += 1) {
    const mid = (ys[i] + ys[i + 1]) / 2;
    parts.push(`<text x="${lx2 - 14}" y="${Y(mid)}" font-size="10.5" fill="${INK}" text-anchor="middle" transform="rotate(-90 ${lx2 - 14} ${Y(mid)})">${(ys[i + 1] - ys[i]).toFixed(1)}m</text>`);
  }

  // 坐标轴刻度（每 5m）
  for (let m = 0; m <= W; m += 5) parts.push(`<text x="${X(m)}" y="${Y(D) + 20}" font-size="9.5" fill="${SOFT}" text-anchor="middle">${m}</text>`);
  for (let m = 0; m <= D; m += 5) parts.push(`<text x="${X(0) - 8}" y="${Y(m) + 3}" font-size="9.5" fill="${SOFT}" text-anchor="end">${m}</text>`);

  // 比例尺
  const sbX = X(0);
  const sbY = height - 96;
  parts.push(`<g stroke="${INK}" fill="${INK}"><line x1="${sbX}" y1="${sbY}" x2="${sbX + 5 * px}" y2="${sbY}" stroke-width="2"/>`);
  for (let m = 0; m <= 5; m += 1) parts.push(`<line x1="${sbX + m * px}" y1="${sbY - 4}" x2="${sbX + m * px}" y2="${sbY + 4}" stroke-width="1.2"/>`);
  parts.push('</g>');
  parts.push(`<text x="${sbX}" y="${sbY + 18}" font-size="10.5" fill="${INK}">0</text><text x="${sbX + 5 * px}" y="${sbY + 18}" font-size="10.5" fill="${INK}" text-anchor="end">5m</text>`);
  parts.push(`<text x="${sbX + 5 * px + 24}" y="${sbY + 3}" font-size="11" fill="${SOFT}">比例尺 ｜ 1 m 网格</text>`);

  // ===== 右侧信息栏 =====
  const sx = 1200;
  const sw = 344;
  parts.push(`<rect x="${sx}" y="${padT}" width="${sw}" height="${height - padT - 44}" fill="#fffdf8" stroke="#d9d0be"/>`);
  parts.push(`<text x="${sx + 18}" y="${padT + 34}" font-size="17" font-weight="700" fill="${INK}">点位表</text>`);
  parts.push(`<text x="${sx + sw - 16}" y="${padT + 34}" font-size="10.5" fill="${SOFT}" text-anchor="end">编号 / 名称 / 尺寸（mm）</text>`);
  let yy = padT + 60;
  for (const row of rows) {
    parts.push(`<circle cx="${sx + 27}" cy="${yy - 4}" r="9" fill="#fffdf8" stroke="${INK}" stroke-width="1"/>`);
    parts.push(`<text x="${sx + 27}" y="${yy - 0.5}" font-size="10" font-weight="700" fill="${INK}" text-anchor="middle">${row.n}</text>`);
    parts.push(`<text x="${sx + 44}" y="${yy}" font-size="11.5" fill="${INK}">${esc(row.name)}</text>`);
    parts.push(`<text x="${sx + sw - 16}" y="${yy}" font-size="10.5" fill="${SOFT}" text-anchor="end">${esc(row.size)}</text>`);
    yy += 23;
  }

  // 图例
  yy += 18;
  parts.push(`<text x="${sx + 18}" y="${yy}" font-size="13" font-weight="700" fill="${INK}">图例</text>`);
  yy += 12;
  const legend = [['搭建', CAT_COLOR.搭建], ['家具', CAT_COLOR.家具], ['物料', CAT_COLOR.物料], ['设备', CAT_COLOR.设备]];
  for (let i = 0; i < legend.length; i += 1) {
    const [name, c] = legend[i];
    const lx = sx + 18 + (i % 2) * 160;
    const ly = yy + Math.floor(i / 2) * 24;
    parts.push(`<rect x="${lx}" y="${ly - 11}" width="16" height="14" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.1"/>`);
    parts.push(`<text x="${lx + 24}" y="${ly + 1}" font-size="11" fill="${INK}">${name}</text>`);
  }
  yy += 2 * 24 + 16;

  // 数据
  parts.push(`<text x="${sx + 18}" y="${yy}" font-size="13" font-weight="700" fill="${INK}">关键数据</text>`);
  yy += 22;
  const stats = [
    ['面积', `${round(W * D, 1)} ㎡`],
    ['坐席', `${layout.seats.count} 座（容量 ${layout.seats.capacity} 座）`],
    ['舞台', `${st.w.toFixed(1)} × ${st.d.toFixed(1)} m`],
    ['背景板', `${mm(bd.w)} × ${mm(bd.h)} mm`],
    ['中通道', `${layout.aisle.center.toFixed(1)} m 净宽`],
    ['层高', `${brief.ceiling.toFixed(1)} m`]
  ];
  for (const [k, v] of stats) {
    parts.push(`<text x="${sx + 18}" y="${yy}" font-size="10.5" fill="${SOFT}">${k}</text>`);
    parts.push(`<text x="${sx + 78}" y="${yy}" font-size="11" fill="${INK}">${esc(v)}</text>`);
    yy += 20;
  }

  // 底部说明
  parts.push(`<text x="60" y="${height - 54}" font-size="11" fill="${SOFT}">注：本图为方案点位示意，尺寸以现场复尺为准；点位、物料与报价同源计算，不作为施工图。</text>`);
  parts.push(`<text x="60" y="${height - 34}" font-size="11" fill="${SOFT}">${esc(brief.client)} ｜ 活动：${esc(brief.activity)} ｜ ${esc(brief.date || '')}</text>`);

  // 印章
  parts.push(`<g transform="translate(60 ${height - 178}) rotate(-3)"><rect width="150" height="62" fill="none" stroke="${ACCENT}" stroke-width="2.5"/><text x="75" y="27" font-size="16" fill="${ACCENT}" text-anchor="middle" font-weight="700">点位示意</text><text x="75" y="46" font-size="10" fill="${ACCENT}" text-anchor="middle">非施工图 · 现场复尺</text></g>`);

  // 指北针（右上角）
  const nx = sx + sw - 38;
  const ny = padT + 18;
  parts.push(`<g transform="translate(${nx} ${ny})"><circle r="16" fill="none" stroke="${SOFT}" stroke-width="1"/><path d="M 0 -13 L 5 6 L 0 2 L -5 6 Z" fill="${INK}"/><text y="-20" font-size="10" fill="${SOFT}" text-anchor="middle">N</text></g>`);

  parts.push('</svg>');
  return parts.join('');
}

export function svgRender({ brief, layout }) {
  const W = brief.width;
  const D = brief.depth;
  const s = Math.min(30, 820 / (W + D));
  const cx = 560;
  const cy = 210;
  const width = 1120;
  const height = 700;
  const P = (x, y, z = 0) => [round(cx + (x - y) * 0.866 * s, 2), round(cy + (x + y) * 0.5 * s - z * 0.85 * s, 2)];
  const poly = (pts, fill, stroke = 'none', sw = 1, opacity = 1) =>
    `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"/>`;

  const box = (x, y, w, d, h, colors) => {
    const p1 = P(x, y, h);
    const p2 = P(x + w, y, h);
    const p3 = P(x + w, y + d, h);
    const p4 = P(x, y + d, h);
    const b4 = P(x, y + d, 0);
    const b3 = P(x + w, y + d, 0);
    const b1 = P(x, y, 0);
    const parts = [];
    parts.push(poly([p1, p2, p3, p4], colors.top, colors.stroke, 1));
    parts.push(poly([p4, p3, b3, b4], colors.front, colors.stroke, 1));
    parts.push(poly([p2, p1, b1, b3], colors.side, colors.stroke, 1));
    return parts.join('');
  };

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Songti SC, SimSun, serif">`);
  parts.push(`<rect width="${width}" height="${height}" fill="#efe6d2"/>`);
  parts.push(`<text x="40" y="52" font-size="22" font-weight="700" fill="#23201c">${esc(brief.venueName)} · 现场效果示意</text>`);
  parts.push(`<text x="40" y="78" font-size="13" fill="#6f6553">${esc(brief.activity)} ｜ ${brief.attendees} 人 ｜ ${esc(brief.style)} ｜ 按点位图生成</text>`);

  // 地面
  const floor = [P(0, 0), P(W, 0), P(W, D), P(0, D)];
  parts.push(poly(floor, '#fffdf6', '#cbbfa2', 1.5));

  // 网格
  parts.push('<g stroke="#e3d8c0" stroke-width="0.7" opacity="0.9">');
  for (let m = 1; m < W; m += 2) parts.push(`<line x1="${P(m, 0)[0]}" y1="${P(m, 0)[1]}" x2="${P(m, D)[0]}" y2="${P(m, D)[1]}"/>`);
  for (let m = 1; m < D; m += 2) parts.push(`<line x1="${P(0, m)[0]}" y1="${P(0, m)[1]}" x2="${P(W, m)[0]}" y2="${P(W, m)[1]}"/>`);
  parts.push('</g>');

  // 两面背景墙
  const backH = Math.min(brief.ceiling, 5.4);
  parts.push(poly([P(0, 0), P(W, 0), P(W, 0, backH), P(0, 0, backH)], '#f3ead8', '#cbbfa2', 1));
  parts.push(poly([P(W, 0), P(W, D), P(W, D, backH), P(W, 0, backH)], '#e9dfc9', '#cbbfa2', 1));

  // 背景板
  const bd = layout.backdrop;
  parts.push(box(bd.x, bd.y, bd.w, bd.d, bd.h, { top: '#8c2f24', front: '#a63b2a', side: '#7c2a20', stroke: '#5a1d15' }));
  const bc = P(bd.x + bd.w / 2, bd.y + bd.d, bd.h * 0.82);
  parts.push(`<text x="${bc[0]}" y="${bc[1]}" font-size="${Math.max(10, Math.round(s * 0.55))}" fill="#f6efdd" text-anchor="middle" opacity="0.9" letter-spacing="2">主 视 觉</text>`);

  // 舞台
  const st = layout.stage;
  parts.push(box(st.x, st.y, st.w, st.d, 0.4, { top: '#c9a24b', front: '#b98a2f', side: '#9d731f', stroke: '#6b4d12' }));
  parts.push(box(st.x + 0.1, st.y + 0.1, st.w - 0.2, st.d - 0.2, 0.42, { top: '#a63b2a', front: '#8c2f24', side: '#7c2a20', stroke: '#5a1d15' }));

  // 讲台
  const pd = layout.items.find((i) => i.id === 'podium');
  if (pd) parts.push(box(pd.x, pd.y, pd.w, pd.d, 1.1, { top: '#d9d2c2', front: '#bdb5a3', side: '#a39c8c', stroke: '#6f6553' }));

  // 椅子（由后往前画）
  const chairs = layout.items.filter((i) => i.rateId === 'chair').sort((a, b) => (a.x + a.y) - (b.x + b.y));
  const chairParts = [];
  for (const c of chairs) {
    chairParts.push(box(c.x, c.y, c.w, c.d, 0.85, { top: '#e8e2d3', front: '#cfc7b5', side: '#bdb5a3', stroke: '#8a8578' }));
  }
  parts.push(chairParts.join(''));

  // 签到台 / 指引牌 / 花艺 / 摄影位
  for (const it of layout.items.filter((i) => ['desk', 'sign', 'flower', 'photo', 'sofa'].includes(i.rateId))) {
    const palette = {
      desk: { top: '#efe4c8', front: '#d8c9a6', side: '#c3b48f', stroke: '#8a7a55' },
      sign: { top: '#e3c98c', front: '#c9a24b', side: '#a8832f', stroke: '#6b4d12' },
      flower: { top: '#b8c9a8', front: '#8fa787', side: '#6f8a68', stroke: '#47603f' },
      photo: { top: '#d8cdb8', front: '#bdb29c', side: '#a49a86', stroke: '#6f6553' },
      sofa: { top: '#c2cbd6', front: '#9fb0c3', side: '#8798ab', stroke: '#4d5c6e' }
    }[it.rateId];
    parts.push(box(it.x, it.y, it.w, it.d, it.h || 0.8, palette));
  }

  // 桁架与灯
  for (const t of layout.items.filter((i) => i.rateId === 'truss')) {
    parts.push(box(t.x, t.y, t.w, t.d, t.h, { top: '#4a463f', front: '#2a2622', side: '#1b1917', stroke: '#111' }));
  }
  const trussY = 0.3;
  const tL = layout.items.find((i) => i.id === 'trussL');
  const tR = layout.items.find((i) => i.id === 'trussR');
  if (tL && tR) {
    const a = P(tL.x + 0.25, trussY + 0.25, tL.h);
    const b = P(tR.x + 0.25, trussY + 0.25, tR.h);
    parts.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#2a2622" stroke-width="6"/>`);
    parts.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#6f6553" stroke-width="1.4" stroke-dasharray="6 5"/>`);
    for (let i = 1; i <= 4; i += 1) {
      const x = tL.x + 0.25 + ((tR.x - tL.x) * i) / 5;
      const top = P(x, trussY + 0.25, tL.h);
      const aim = P(x, st.y + st.d * 0.6, 0);
      parts.push(`<polygon points="${top[0]},${top[1]} ${aim[0] - 26},${aim[1]} ${aim[0] + 26},${aim[1]}" fill="#e3b23c" fill-opacity="0.13"/>`);
      parts.push(`<circle cx="${top[0]}" cy="${top[1]}" r="5" fill="#2a2622" stroke="#e3b23c" stroke-width="1.6"/>`);
    }
  }

  // 通道地毯
  const carpet = layout.items.find((i) => i.id === 'aisleCarpet');
  if (carpet) {
    const q = [P(carpet.x, carpet.y, 0.01), P(carpet.x + carpet.w, carpet.y, 0.01), P(carpet.x + carpet.w, carpet.y + carpet.d, 0.01), P(carpet.x, carpet.y + carpet.d, 0.01)];
    parts.push(poly(q, '#b6402a', 'none', 0, 0.35));
  }

  // 门口提示
  const door = P(W / 2, D);
  parts.push(`<text x="${door[0]}" y="${door[1] + 26}" font-size="13" fill="#a63b2a" text-anchor="middle">入口</text>`);

  // 说明与印章
  parts.push(`<text x="40" y="${height - 72}" font-size="13" fill="#4a463f">尺寸与点位来自同一次计算：场地 ${brief.width}×${brief.depth}m，舞台 ${st.w}×${st.d}m，背景板 ${Math.round(bd.w * 1000)}×${Math.round(bd.h * 1000)}mm，坐席 ${layout.seats.count} 座。</text>`);
  parts.push(`<text x="40" y="${height - 50}" font-size="12" fill="#6f6553">渲染基于点位与素材库，不含现场光线、材质与配色误差；正式出图前需与客户确认 logo 与主色。</text>`);
  parts.push(`<g transform="translate(${width - 300} ${height - 120}) rotate(-7)"><rect width="230" height="86" fill="none" stroke="#a63b2a" stroke-width="4"/><text x="115" y="36" font-size="26" fill="#a63b2a" text-anchor="middle" font-weight="700">示意</text><text x="115" y="60" font-size="12" fill="#a63b2a" text-anchor="middle">效果图 · 非实景</text><text x="115" y="76" font-size="10" fill="#a63b2a" text-anchor="middle">以现场搭出为准</text></g>`);
  parts.push(`<text x="${width / 2}" y="${height / 2}" font-size="118" fill="#a63b2a" fill-opacity="0.07" text-anchor="middle" transform="rotate(-18 ${width / 2} ${height / 2})" font-weight="700">示意 · 非实景</text>`);

  parts.push('</svg>');
  return parts.join('');
}

export function buildProject({ brief, rates, now = new Date() }) {
  const normalized = normalizeBrief(brief);
  const layout = buildLayout(normalized);
  const bom = layout.bom;
  const quote = buildQuote(bom, rates);
  const checks = checkLayout(layout, normalized, quote);
  const doc = buildPlanDoc({ brief: normalized, layout, quote });
  return {
    brief: normalized,
    layout,
    bom,
    quote,
    checks,
    doc,
    generatedAt: now.toISOString(),
    ok: checks.every((c) => c.ok)
  };
}
