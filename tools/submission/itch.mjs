// Spec 5 task 5 (reduced): pick the files the itch.io page needs from dist/,
// check them, and write a zip. Node built-ins only.
import { crc32, deflateRawSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';

// Text that looks like a URL but is never fetched by the app:
// XML namespace identifiers and the React error-message link.
const URL_ALLOW = [/^https?:\/\/www\.w3\.org\//, /^https:\/\/react\.dev\/errors\//];

export function listFiles(root, rel = '') {
  const out = [];
  for (const name of readdirSync(join(root, rel)).sort()) {
    const p = rel ? `${rel}/${name}` : name;
    if (statSync(join(root, p)).isDirectory()) out.push(...listFiles(root, p));
    else out.push(p);
  }
  return out;
}

// Files reachable from index.html: html src/href, then "./name.js|css" strings and
// `new URL(\`name\`, import.meta.url)` worker names inside each reachable asset.
export function reachable(files, read) {
  const set = new Set(files);
  const seen = new Set(['index.html']);
  const queue = ['index.html'];
  while (queue.length) {
    const cur = queue.shift();
    const text = read(cur);
    const dir = posix.dirname(cur);
    const refs = [...text.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
    refs.push(...[...text.matchAll(/["'`](\.\/[\w.-]+\.(?:js|css))["'`]/g)].map((m) => m[1]));
    refs.push(...[...text.matchAll(/["'`]([\w.-]+\.worker-[\w-]+\.js)["'`]/g)].map((m) => m[1]));
    for (const r of refs) {
      const p = posix.normalize(r.startsWith('./') && cur === 'index.html' ? r.slice(2) : posix.join(dir, r));
      if (set.has(p) && !seen.has(p)) { seen.add(p); queue.push(p); }
    }
  }
  return [...seen].sort();
}

// Returns a list of problem strings (empty means the files pass).
export function checkSite(names, read) {
  const problems = [];
  if (!names.includes('index.html')) problems.push('index.html is not at the root');
  if (names.some((n) => /(^|\/)compare[^/]*$/.test(n))) problems.push('compare file included');
  for (const n of names) if (/\.(html|js)$/.test(n) && read(n).includes('compare.html')) problems.push(`${n} links to compare.html, which is not shipped`);
  if (!names.some((n) => /^assets\/reconstruct\.worker-[\w-]+\.js$/.test(n))) problems.push('worker file missing');
  for (const n of names) {
    if (!/\.(html|js|css)$/.test(n)) continue;
    const text = read(n);
    for (const m of text.matchAll(/https?:\/\/[^\s"'`)\\,<>]+/g)) {
      if (!URL_ALLOW.some((re) => re.test(m[0]))) problems.push(`${n}: external URL ${m[0]}`);
    }
    for (const m of text.matchAll(/(?:src|href|url\()\s*=?\s*["']?(\/[^/"')\s][^"')\s]*)/g)) {
      problems.push(`${n}: root-absolute path ${m[1]}`);
    }
    if (/(?:src|href)="\/\//.test(text)) problems.push(`${n}: protocol-relative URL`);
  }
  return problems;
}

// Minimal zip writer (deflate, fixed timestamp so output is deterministic).
export function makeZip(entries) {
  const DOS_TIME = 0, DOS_DATE = (1 << 5) | 1; // 1980-01-01
  const locals = [], centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const comp = deflateRawSync(data, { level: 9 });
    const store = comp.length >= data.length;
    const body = store ? data : comp;
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(store ? 0 : 8, 8); lh.writeUInt16LE(DOS_TIME, 10); lh.writeUInt16LE(DOS_DATE, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(store ? 0 : 8, 10); ch.writeUInt16LE(DOS_TIME, 12); ch.writeUInt16LE(DOS_DATE, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, nameBuf, body);
    centrals.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// Reads the central directory back: [{ name, size, method }]. Used by tests and the CLI report.
export function listZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(p + 28);
    out.push({ name: buf.toString('utf8', p + 46, p + 46 + nameLen), size: buf.readUInt32LE(p + 24), method: buf.readUInt16LE(p + 10) });
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
