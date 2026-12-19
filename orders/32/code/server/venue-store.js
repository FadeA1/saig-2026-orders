import fs from 'node:fs';
import path from 'node:path';
import { RATE_SEED, BRIEF_SEED } from './engine/venue-seed.js';
import { buildProject } from './engine/venue.js';

export function createVenueStore(file) {
  const blank = () => ({ counter: 0, rates: RATE_SEED.map((r) => ({ ...r })), projects: [] });
  let state = blank();

  function seedProjects() {
    for (const brief of BRIEF_SEED) {
      const t0 = process.hrtime.bigint();
      const built = buildProject({ brief, rates: state.rates });
      const durationMs = Number(process.hrtime.bigint() - t0) / 1e6;
      state.counter += 1;
      state.projects.unshift({
        id: `evt_${Math.random().toString(36).slice(2, 9)}`,
        no: `EVT-${String(state.counter).padStart(2, '0')}`,
        brief,
        rates: state.rates.map((r) => ({ ...r })),
        durationMs: Math.round(durationMs * 10) / 10,
        generatedAt: new Date().toISOString(),
        summary: {
          client: brief.client,
          venueName: brief.venueName,
          attendees: brief.attendees,
          total: built.quote.total,
          ok: built.ok
        }
      });
    }
  }

  function load() {
    if (!fs.existsSync(file)) {
      seedProjects();
      save();
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (raw && Array.isArray(raw.rates) && Array.isArray(raw.projects)) {
        state = { counter: Number(raw.counter) || raw.projects.length, rates: raw.rates, projects: raw.projects };
      }
    } catch (err) {
      console.error(`[venue] 读取 ${file} 失败，重建示例: ${err.message}`);
      state = blank();
      seedProjects();
      save();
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
    rates() {
      return state.rates;
    },
    setRates(rates) {
      state.rates = rates;
      save();
      return state.rates;
    },
    projects() {
      return state.projects;
    },
    get(id) {
      return state.projects.find((p) => p.id === id) || null;
    },
    create(brief) {
      state.counter += 1;
      const t0 = process.hrtime.bigint();
      const built = buildProject({ brief, rates: state.rates });
      const durationMs = Number(process.hrtime.bigint() - t0) / 1e6;
      const project = {
        id: `evt_${Math.random().toString(36).slice(2, 9)}`,
        no: `EVT-${String(state.counter).padStart(2, '0')}`,
        brief: built.brief,
        rates: state.rates.map((r) => ({ ...r })),
        durationMs: Math.round(durationMs * 10) / 10,
        generatedAt: new Date().toISOString(),
        summary: {
          client: built.brief.client,
          venueName: built.brief.venueName,
          attendees: built.brief.attendees,
          total: built.quote.total,
          ok: built.ok
        }
      };
      state.projects.unshift(project);
      save();
      return project;
    },
    rebuild(project) {
      return buildProject({ brief: project.brief, rates: project.rates });
    },
    updateBrief(id, patch) {
      const p = state.projects.find((x) => x.id === id);
      if (!p) return null;
      p.brief = { ...p.brief, ...patch };
      p.generatedAt = new Date().toISOString();
      save();
      return p;
    },
    remove(id) {
      const idx = state.projects.findIndex((p) => p.id === id);
      if (idx === -1) return false;
      state.projects.splice(idx, 1);
      save();
      return true;
    }
  };
}
