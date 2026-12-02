// Writes the head sample drawings (front, side, top) as PNG files in docs/samples/.
// Source: the Blender head fixture masks. Inside = opaque dark grey, outside = fully transparent.
// Run: node tools/submission/make-samples.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const data = JSON.parse(readFileSync('src/reconstruction/fixtures-data/blender-head.json', 'utf8'));
const n = data.imageSize;

const crcTable = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}
function png(rows) {
  const stride = n * 4 + 1;
  const raw = Buffer.alloc(stride * n); // filter byte 0 per row; pixels start transparent black
  rows.forEach((row, r) => {
    for (const [start, len] of row) {
      for (let c = start; c < start + len; c++) {
        const o = r * stride + 1 + c * 4;
        raw[o] = raw[o + 1] = raw[o + 2] = 40;
        raw[o + 3] = 255;
      }
    }
  });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0);
  ihdr.writeUInt32BE(n, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('docs/samples', { recursive: true });
for (const [view, name] of [['front', 'head-front'], ['side', 'head-side-left'], ['top', 'head-top']]) {
  const file = `docs/samples/${name}.png`;
  const buf = png(data[view].rows);
  writeFileSync(file, buf);
  console.log(file, buf.length, 'bytes', createHash('sha256').update(buf).digest('hex'));
}
