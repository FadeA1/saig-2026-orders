import fs from 'node:fs';
import path from 'node:path';

function yymmdd(date = new Date()) {
  const y = String(date.getFullYear()).slice(2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function createStore(file) {
  let state = { counter: 0, orders: [] };

  function load() {
    if (!fs.existsSync(file)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw && Array.isArray(raw.orders)) {
        state = { counter: Number(raw.counter) || raw.orders.length, orders: raw.orders };
      }
    } catch (err) {
      console.error(`[store] 读取 ${file} 失败，使用空数据: ${err.message}`);
    }
  }

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, file);
  }

  load();

  return {
    list() {
      return state.orders;
    },
    get(id) {
      return state.orders.find((o) => o.id === id) || null;
    },
    create(fields = {}) {
      state.counter += 1;
      const now = new Date();
      const order = {
        id: `ord_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        no: `SAIG-${yymmdd(now)}-${String(state.counter).padStart(2, '0')}`,
        status: 'intake',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        ...fields
      };
      state.orders.unshift(order);
      save();
      return order;
    },
    update(id, patch = {}) {
      const order = state.orders.find((o) => o.id === id);
      if (!order) return null;
      Object.assign(order, patch, { updatedAt: new Date().toISOString() });
      save();
      return order;
    },
    remove(id) {
      const idx = state.orders.findIndex((o) => o.id === id);
      if (idx === -1) return false;
      state.orders.splice(idx, 1);
      save();
      return true;
    }
  };
}
