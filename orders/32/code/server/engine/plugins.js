import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../plugins');

export function loadPlugins(dir = DEFAULT_DIR) {
  const plugins = [];
  if (!fs.existsSync(dir)) return plugins;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(dir, entry.name, 'plugin.json');
    if (!fs.existsSync(file)) continue;
    try {
      const plugin = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!plugin.id) plugin.id = entry.name;
      plugins.push(normalizePlugin(plugin));
    } catch (err) {
      console.error(`[plugins] 跳过无法解析的插件 ${file}: ${err.message}`);
    }
  }
  return plugins.sort((a, b) => (a.id === 'generic' ? 1 : b.id === 'generic' ? -1 : a.id.localeCompare(b.id)));
}

function normalizePlugin(p) {
  return {
    id: p.id,
    name: p.name || p.id,
    tagline: p.tagline || '',
    keywords: Array.isArray(p.keywords) ? p.keywords : [],
    questions: Array.isArray(p.questions) ? p.questions : [],
    criteria: Array.isArray(p.criteria) ? p.criteria : [],
    outOfScope: Array.isArray(p.outOfScope) ? p.outOfScope : [],
    risks: Array.isArray(p.risks) ? p.risks : [],
    kpis: Array.isArray(p.kpis) ? p.kpis : [],
    evals: Array.isArray(p.evals) ? p.evals : [],
    toolHints: Array.isArray(p.toolHints) ? p.toolHints : [],
    demoScript: Array.isArray(p.demoScript) ? p.demoScript : [],
    roleNames: Array.isArray(p.roleNames) && p.roleNames.length ? p.roleNames : ['数字交付专员', '流程值守员']
  };
}

export function matchPlugins(text, plugins) {
  const haystack = String(text || '').toLowerCase();
  return plugins
    .map((plugin) => {
      const hits = plugin.keywords.filter((kw) => haystack.includes(String(kw).toLowerCase()));
      return { plugin, score: hits.length, hits };
    })
    .sort((a, b) => b.score - a.score);
}

export function pickPlugin(text, plugins) {
  const ranked = matchPlugins(text, plugins);
  const best = ranked.find((r) => r.score > 0);
  const fallback = plugins.find((p) => p.id === 'generic') || plugins[0];
  if (!best) return { plugin: fallback, score: 0, hits: [] };
  return best;
}

export function getPlugin(id, plugins) {
  return plugins.find((p) => p.id === id) || plugins.find((p) => p.id === 'generic') || plugins[0];
}
