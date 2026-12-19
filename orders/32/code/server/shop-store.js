import fs from 'node:fs';
import path from 'node:path';
import { seedShop } from './engine/shop-seed.js';

export function createShopStore(file) {
  let state = seedShop();

  function load() {
    if (!fs.existsSync(file)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw && raw.menu && Array.isArray(raw.menu.items)) {
        state = {
          settings: { ...seedShop().settings, ...(raw.settings || {}) },
          menu: { ...raw.menu, categories: Array.isArray(raw.menu.categories) ? raw.menu.categories : [] },
          orders: Array.isArray(raw.orders) ? raw.orders : [],
          counter: Number(raw.counter) || 0
        };
      }
    } catch (err) {
      console.error(`[shop] 读取 ${file} 失败，用示例菜单: ${err.message}`);
    }
  }

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, file);
  }

  function touchMenu() {
    state.menu.version = (Number(state.menu.version) || 0) + 1;
    state.menu.updatedAt = new Date().toISOString();
  }

  load();

  return {
    settings() {
      return { ...state.settings };
    },
    setSettings(patch = {}) {
      state.settings = { ...state.settings, ...patch };
      save();
      return this.settings();
    },
    menu() {
      return state.menu;
    },
    items() {
      return state.menu.items;
    },
    getItem(id) {
      return state.menu.items.find((i) => i.id === id) || null;
    },
    addItem(item) {
      state.menu.items.push(item);
      touchMenu();
      save();
      return item;
    },
    updateItem(id, patch) {
      const item = this.getItem(id);
      if (!item) return null;
      Object.assign(item, patch);
      touchMenu();
      save();
      return item;
    },
    removeItem(id) {
      const idx = state.menu.items.findIndex((i) => i.id === id);
      if (idx === -1) return false;
      state.menu.items.splice(idx, 1);
      touchMenu();
      save();
      return true;
    },
    nextSeq() {
      state.counter += 1;
      save();
      return state.counter;
    },
    orders() {
      return state.orders;
    },
    getOrder(id) {
      return state.orders.find((o) => o.id === id) || null;
    },
    addOrder(order) {
      state.orders.unshift(order);
      save();
      return order;
    },
    updateOrder(id, patch) {
      const order = this.getOrder(id);
      if (!order) return null;
      Object.assign(order, patch);
      save();
      return order;
    },
    makeId() {
      return `tk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    }
  };
}
