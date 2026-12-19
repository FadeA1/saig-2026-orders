// SAIG 分工方式实测：并发写冲突实验 + 调度模拟（2000 次蒙特卡洛）
// 运行：node experiments/run.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve('experiments');
const TMP = resolve(ROOT, 'tmp');
mkdirSync(TMP, { recursive: true });

// ---------- 实验 1：两个进程同时读改写同一文件（无锁）vs 先后写 ----------
async function concurrentWrites(iterations, parallel) {
  const file = resolve(TMP, 'shared.json');
  writeFileSync(file, JSON.stringify({ count: 0 }));
  const worker = () => new Promise((done) => {
    const code = `
      const fs = require('fs');
      const p = ${JSON.stringify(file)};
      for (let i = 0; i < ${iterations}; i++) {
        const d = JSON.parse(fs.readFileSync(p, 'utf8'));
        d.count++;
        fs.writeFileSync(p, JSON.stringify(d));
      }`;
    spawn(process.execPath, ['-e', code], { stdio: 'ignore' }).on('exit', done);
  });
  if (parallel) await Promise.all([worker(), worker()]);
  else { await worker(); await worker(); }
  const d = JSON.parse(readFileSync(file, 'utf8'));
  const expected = iterations * 2;
  return { expected, actual: d.count, lost: expected - d.count, lostRate: +((expected - d.count) / expected).toFixed(4) };
}

// ---------- 实验 2：本机真实操作耗时 ----------
function time(label, args) {
  return new Promise((done) => {
    const t = Date.now();
    spawn(process.execPath, args, { stdio: 'ignore' }).on('exit', () => done({ label, ms: Date.now() - t }));
  });
}

// ---------- 实验 3：4 单 × 4 工的调度模拟 ----------
// 每个工位占工具 toolMin 分钟（工具自己跑），其中前段需要你亲自盯 humanMin 分钟。
// 人一次只能盯一个；每个工具同时只干一件事；工位依赖上一工位完成。
const STAGES = [
  { id: 'S1', tool: 'WorkBuddy', toolMin: 5, sd: 2, humanMin: 5 },   // 拆单：全程要人
  { id: 'S2', tool: 'Qoder',     toolMin: 22, sd: 6, humanMin: 4 },  // 写码：人盯 4 分钟下指令，剩下机器跑
  { id: 'S3', tool: 'dsh',       toolMin: 10, sd: 3, humanMin: 2 },  // 测试+红队：机器跑，人看结果 2 分钟
  { id: 'S4', tool: 'WorkBuddy', toolMin: 6, sd: 2, humanMin: 6 },   // 收尾：全程要人
];
const N = Number(process.env.TASKS || 4);
const TASKS = N;
const REPS = 2000;
const SW = Number(process.env.SW || 3);

function sample(mean, sd) {
  const u = Math.random() + Math.random() + Math.random() + Math.random() - 2;
  return Math.max(1, mean + sd * 1.7 * u);
}

// 人的空闲日历：数组 [start,end] 已占用区间。返回 ≥t 且能连续空出 dur 的最早开始时间
function earliestHuman(busy, t, dur) {
  let s = t;
  const sorted = busy.slice().sort((a, b) => a[0] - b[0]);
  for (const [a, b] of sorted) {
    if (s + dur <= a) break;      // 在它之前能放下
    if (s < b) s = b;             // 被它挡住 → 推到它结束
  }
  return s;
}

function simulate({ overlap, sameDir, switchPenalty, conflictP }) {
  const toolFree = { WorkBuddy: 0, Qoder: 0, dsh: 0 };
  const humanBusy = [];
  const jobEnd = {};
  const taskEnd = Array(TASKS).fill(0);
  const pending = new Set();
  let lastHumanTask = -1;
  for (let t = 0; t < TASKS; t++) for (let s = 0; s < STAGES.length; s++) pending.add(`${t}-${s}`);

  while (pending.size) {
    let best = null;
    for (const key of pending) {
      const [t, s] = key.split('-').map(Number);
      const st = STAGES[s];
      if (s > 0 && jobEnd[`${t}-${s - 1}`] === undefined) continue;
      const ready = Math.max(
        toolFree[st.tool],
        s === 0 ? (t === 0 ? 0 : (overlap ? 0 : (jobEnd[`${t - 1}-${STAGES.length - 1}`] ?? Infinity))) : jobEnd[`${t}-${s - 1}`],
      );
      const humanStart = earliestHuman(humanBusy, ready, st.humanMin);
      if (!best || humanStart < best.humanStart) best = { key, t, s, st, humanStart };
    }
    const { t, s, st, humanStart } = best;
    let dur = sample(st.toolMin, st.sd);
    // 切换损耗：只有人从一单切到另一单时才发生
    if (overlap && switchPenalty && lastHumanTask !== -1 && lastHumanTask !== t) {
      dur += switchPenalty * (0.6 + Math.random());
    }
    if (sameDir && overlap && t > 0 && Math.random() < conflictP * 6) dur += sample(12, 4); // 同目录被别单改坏 → 返工
    const start = humanStart;
    const end = start + dur;
    humanBusy.push([start, start + st.humanMin]);
    toolFree[st.tool] = end;
    jobEnd[best.key] = end;
    taskEnd[t] = Math.max(taskEnd[t], end);
    lastHumanTask = t;
    pending.delete(best.key);
  }
  return Math.max(...taskEnd);
}

const conflicts = {
  noLockParallel: await concurrentWrites(100, true),
  sequentialLocked: await concurrentWrites(100, false),
};
const timings = [
  await time('node 进程空转', ['-e', 'console.log(1)']),
  await time('node 生成 200 条模拟订单', ['-e',
    "const fs=require('fs');const k=['same_pair','low_score','sock'];const rows=Array.from({length:200},(_,i)=>({id:i,from:i%20,to:(i*7+3)%20,stars:1+(i*3)%5,kind:k[i%3]}));fs.writeFileSync('experiments/tmp/seed.json',JSON.stringify(rows));"]),
];

const conflictP = Math.max(0.01, Math.max(conflicts.noLockParallel.lostRate, conflicts.sequentialLocked.lostRate));
function stat(name, opts) {
  const xs = Array.from({ length: REPS }, () => simulate(opts)).sort((a, b) => a - b);
  const mean = xs.reduce((a, b) => a + b, 0) / REPS;
  return { name, meanMin: +mean.toFixed(1), p50Min: +xs[Math.floor(REPS * 0.5)].toFixed(1), p90Min: +xs[Math.floor(REPS * 0.9)].toFixed(1) };
}
const strategies = [
  stat('A 纯串行：一单四棒做完再做下一单', { overlap: false, sameDir: false, switchPenalty: 0, conflictP }),
  stat('B 流水线+目录隔离：单内接力、单间交错', { overlap: true, sameDir: false, switchPenalty: SW, conflictP }),
  stat('C 乱并行：单间交错+同目录同改', { overlap: true, sameDir: true, switchPenalty: SW, conflictP }),
];
const results = { conflicts, timings, strategies };
writeFileSync(resolve(ROOT, 'results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));