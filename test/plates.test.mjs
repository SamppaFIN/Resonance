import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EDGE, FIELDS, morph, sample, N } from '../resonance/js/plates.js';
import { PLATES } from '../resonance/js/model.js';
import { Sand } from '../resonance/js/sand.js';

test('levyjen reunat ovat ehjiä ja mahtuvat yksikköympyrään', () => {
  for (const [id, e] of Object.entries(EDGE)) for (let a = -7; a < 7; a += 0.01) { const r = e(a); assert.ok(r > 0.3 && r <= 1.0001, `${id} ${a} ${r}`); assert.ok(Math.abs(r - e(a + 0.01)) < 0.05, `${id}: hyppy kulmassa ${a}`); }
  assert.ok(Math.abs(EDGE.triangle(-Math.PI / 2) - 1) < 1e-9 && Math.abs(EDGE.triangle(Math.PI / 2) - 0.5) < 1e-9); assert.ok(Math.abs(EDGE.star(-Math.PI / 2) - 1) < 1e-9);
  assert.equal(morph(EDGE.circle, EDGE.triangle, 0)(1), 0.92);
});
test('jokaisella sävelellä on kuvio, jossa on hiljaisia viivoja ja liikkuvia alueita', () => {
  for (const p of PLATES) { assert.equal(FIELDS[p.id].length, p.tones.length); if (p.still) continue;
    for (const f of FIELDS[p.id]) { let plus = 0, all = 0; for (let x = -1; x <= 1; x += 0.02) for (let y = -1; y <= 1; y += 0.02) if (Math.hypot(x, y) < EDGE[p.id](Math.atan2(y, x))) { all++; plus += f(x, y) > 0; } assert.ok(plus / all > 0.15 && plus / all < 0.85, `${p.id} ${plus / all}`); } }
});
test('hiekka asettuu viivoille, kun sävel osuu, ja pysyy levyllä aina', () => {
  const grid = sample(FIELDS.triangle[1]), sand = new Sand(1500); sand.scatter(EDGE.triangle);
  const off = () => { let s = 0; for (let i = 0; i < sand.n; i++) s += Math.abs(grid.u[Math.round((sand.y[i] + 1) / 2 * (N - 1)) * N + Math.round((sand.x[i] + 1) / 2 * (N - 1))]); return s / sand.n; };
  const before = off(); for (let i = 0; i < 300; i++) sand.step(grid, EDGE.triangle, 1, 0, 1 / 60); assert.ok(off() < before * 0.25, `${before} → ${off()}`);
  for (let i = 0; i < 200; i++) sand.step(grid, EDGE.triangle, 0, 2, 1 / 60);
  for (let i = 0; i < sand.n; i++) assert.ok(Math.hypot(sand.x[i], sand.y[i]) <= EDGE.triangle(Math.atan2(sand.y[i], sand.x[i])) + 1e-4);
});
