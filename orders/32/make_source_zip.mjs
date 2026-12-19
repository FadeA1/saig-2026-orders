// 把 #32 的交付源码打成 zip，放到 code/ 根下随站点一起发布，供导师/复检随时下载。
// 用法：node orders/32/make_source_zip.mjs   （在任意目录运行均可）
// 安全：只打源码与文档，排除 data/（避免把运行期数据或潜在凭据打进包里）与已有 zip。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ORDER = import.meta.dirname;
const OUT = path.join(ORDER, 'code', 'saig-32-guest-guide-source.zip');
const INCLUDE_DIRS = ['code']; // code 下的 server/ plugins/ public/ test/ + package.json + README.md
const INCLUDE_FILES = ['README.md', 'acceptance.md', 'DESIGN_SPEC.md', 'API_PLAN.md', 'TEST_PLAN.md', 'PROMPT_main.md', 'PROMPT_negative.md', 'PROMPT_qoder.md', 'redcheck.mjs', 'make_source_zip.mjs', 'make_video_32.py'];
// data/ 整个不打（opc.json / stay.json 这类可能存 Key 的配置绝不外传）；体积素材与缓存也跳过
const SKIP = /(^|[\\/])(node_modules|\.git|\.playwright-cli|data|_archive)([\\/]|$)|\.zip$/i;

const entries = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const rel = path.relative(ORDER, p).replace(/\\/g, '/');
    if (SKIP.test(p)) continue;
    if (e.isDirectory()) walk(p);
    else entries.push({ p, rel });
  }
}
for (const d of INCLUDE_DIRS) {
  const p = path.join(ORDER, d);
  if (fs.existsSync(p)) walk(p);
}
for (const f of INCLUDE_FILES) {
  const p = path.join(ORDER, f);
  if (fs.existsSync(p)) entries.push({ p, rel: f });
}
entries.sort((a, b) => a.rel.localeCompare(b.rel));

// 极简 zip（deflate，UTF-8 文件名）
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const local = [];
const central = [];
let offset = 0;
for (const { p, rel } of entries) {
  const raw = fs.readFileSync(p);
  const comp = zlib.deflateRawSync(raw, { level: 9 });
  const name = Buffer.from('saig-32-guest-guide/' + rel, 'utf8');
  const crc = crc32(raw);
  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4);
  lh.writeUInt16LE(0x0800, 6);
  lh.writeUInt16LE(8, 8);
  lh.writeUInt16LE(0, 10);
  lh.writeUInt16LE(0x21, 12);
  lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(comp.length, 18);
  lh.writeUInt32LE(raw.length, 22);
  lh.writeUInt16LE(name.length, 26);
  lh.writeUInt16LE(0, 28);
  local.push(lh, name, comp);
  const ch = Buffer.alloc(46);
  ch.writeUInt32LE(0x02014b50, 0);
  ch.writeUInt16LE(20, 4);
  ch.writeUInt16LE(20, 6);
  ch.writeUInt16LE(0x0800, 8);
  ch.writeUInt16LE(8, 10);
  ch.writeUInt16LE(0, 12);
  ch.writeUInt16LE(0x21, 14);
  ch.writeUInt32LE(crc, 16);
  ch.writeUInt32LE(comp.length, 20);
  ch.writeUInt32LE(raw.length, 24);
  ch.writeUInt16LE(name.length, 28);
  ch.writeUInt32LE(offset, 42);
  central.push(ch, name);
  offset += lh.length + name.length + comp.length;
}
const cd = Buffer.concat(central);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(entries.length, 8);
eocd.writeUInt16LE(entries.length, 10);
eocd.writeUInt32LE(cd.length, 12);
eocd.writeUInt32LE(offset, 16);
fs.writeFileSync(OUT, Buffer.concat([...local, cd, eocd]));
console.log('zip: ' + OUT + ' · ' + entries.length + ' 个文件 · ' + (fs.statSync(OUT).size / 1024).toFixed(1) + ' KB');