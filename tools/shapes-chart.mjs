// Draws the six-shape comparison as an SVG bar chart (extra and missing volume against the true model).
// Reads checkpoint-c/shapes-results.json, writes checkpoint-c/shapes-chart.svg. Run: node tools/shapes-chart.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dir = 'docs/kiro-workflows/reconstruction-core/checkpoint-c';
const { rows } = JSON.parse(readFileSync(`${dir}/shapes-results.json`, 'utf8'));
const pick = rows.filter((r) => r.imagePx === 1024 && r.grid === 64);
const series = [
  ['twoHull', 'Strict hull, front + side', '#9fb8c2'],
  ['threeHull', 'Strict hull, front + side + top', '#3f7f96'],
  ['threeRound2', 'Round section, 3 views, exponent 2', '#b7791f'],
];
const kind = { head: 'organic', torso: 'organic, arms', bottle: 'round', mug: 'round, handle', crate: 'box', chair: 'hard surface' };
const order = ['head', 'torso', 'bottle', 'mug', 'crate', 'chair'];
const W = 1500, H = 760, left = 230, top = 120, rowH = 95, barH = 22, scale = 13; // px per percent
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial" font-size="18">`;
s += `<rect width="${W}" height="${H}" fill="#f4f1ea"/>`;
s += `<text x="40" y="44" font-size="26" font-weight="700">How far each reconstruction is from the true Blender model (1024 px images, 64 grid)</text>`;
s += `<text x="40" y="76">Right of the line: extra volume that is not in the true shape. Left of the line: true volume that the reconstruction cut away.</text>`;
const zero = left + 420;
s += `<line x1="${zero}" y1="${top - 20}" x2="${zero}" y2="${top + order.length * rowH}" stroke="#1d1b16" stroke-width="2"/>`;
for (const pct of [-30, -20, -10, 10, 20, 30, 40, 50]) {
  const x = zero + pct * scale;
  s += `<line x1="${x}" y1="${top - 20}" x2="${x}" y2="${top + order.length * rowH}" stroke="#d9d3c5"/>`;
  s += `<text x="${x}" y="${top - 26}" text-anchor="middle" font-size="16">${pct > 0 ? '+' : ''}${pct}%</text>`;
}
order.forEach((name, i) => {
  const r = pick.find((x) => x.shape === name);
  const y0 = top + i * rowH;
  s += `<text x="40" y="${y0 + 30}" font-weight="700">${name}</text><text x="40" y="${y0 + 54}" font-size="16">${kind[name]}</text>`;
  series.forEach(([key, , color], k) => {
    const m = r[key];
    const y = y0 + 6 + k * (barH + 4);
    if (m.extraPct > 0) s += `<rect x="${zero}" y="${y}" width="${m.extraPct * scale}" height="${barH}" fill="${color}"/>`;
    if (m.missingPct > 0) s += `<rect x="${zero - m.missingPct * scale}" y="${y}" width="${m.missingPct * scale}" height="${barH}" fill="${color}" opacity="0.85"/>`;
    const label = m.extraPct === 0 && m.missingPct === 0 ? 'exact' : `${m.extraPct ? '+' + m.extraPct + '%' : ''}${m.missingPct ? ' -' + m.missingPct + '%' : ''}`.trim();
    s += `<text x="${zero + Math.max(m.extraPct, 0) * scale + 8}" y="${y + 17}" font-size="15">${label}</text>`;
  });
});
const ly = top + order.length * rowH + 30;
series.forEach(([, label, color], k) => {
  const x = 40 + k * 470;
  s += `<rect x="${x}" y="${ly}" width="26" height="20" fill="${color}"/><text x="${x + 36}" y="${ly + 16}">${label}</text>`;
});
s += `</svg>`;
writeFileSync(`${dir}/shapes-chart.svg`, s);
console.log('wrote shapes-chart.svg');
