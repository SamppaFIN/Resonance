import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLATES, LOW, HIGH, CATCH, create, step, nextPlate, plateDone, toneAt, heightOf, cents, beat, hint } from '../resonance/js/model.js';

const DT = 1 / 60, run = (s, sec, input) => { for (let t = 0; t < sec; t += DT) { const e = step(s, typeof input === 'function' ? input(t) : input, DT); if (e) return { e, t }; } return null; };
const still = (hz) => ({ held: true, y: heightOf(hz), speed: 0 });

test('korkeus ja sävel ovat toistensa käänteislukuja', () => {
  for (const hz of [LOW, 432, 963, HIGH]) assert.ok(Math.abs(toneAt(heightOf(hz)) - hz) < 0.01);
  assert.equal(toneAt(-1), LOW); assert.equal(toneAt(2), toneAt(1));
});
test('sävelet mahtuvat soittimeen eivätkä niiden alueet osu päällekkäin', () => {
  for (const p of PLATES) { const t = [...p.tones].sort((a, b) => a - b); t.forEach((hz, i) => { assert.ok(cents(hz, LOW) > CATCH && cents(HIGH, hz) > CATCH, `${p.id} ${hz}`); if (i) assert.ok(cents(hz, t[i - 1]) > CATCH * 2, p.id); }); }
});
test('kun sormi pysähtyy lähelle, sävel hakeutuu perille ja kuvio valmistuu', () => {
  const s = create(), r = run(s, 12, still(432 * 2 ** (50 / 1200)));
  assert.equal(r.e, 'found'); assert.ok(r.t > 4 && r.t < 7, `kesti ${r.t}`); assert.deepEqual(s.found, [0]);
});
test('huojunta hidastuu nollaan, kun lakkaa pakottamasta', () => {
  const s = create(), i = still(440); step(s, i, DT); const first = beat(s); run(s, 2.5, i); assert.ok(first > 5 && beat(s) < 0.01);
});
test('liikkuva sormi ei saa kuviota, vaikka kulkisi oikean sävelen yli', () => {
  const s = create(); assert.equal(run(s, 30, (t) => ({ held: true, y: heightOf(432) + Math.sin(t * 2) * 0.03, speed: 0.2 })), null); assert.equal(s.found.length, 0);
});
test('kaukana sävelestä pysähtyminen ei riitä', () => { const s = create(); assert.equal(run(s, 20, still(470)), null); });
test('irrottaminen hiipuu, ei nollaa', () => {
  const s = create(); run(s, 4, still(528)); const before = s.lock; assert.ok(before > 0.4); run(s, 0.5, { held: false, y: 0, speed: 0 });
  assert.ok(s.lock > before * 0.7); assert.equal(hint(s), 'stay');
});
test('koko matka: kolme levyä, viimeinen lepo ja paluu alkuun', () => {
  const s = create();
  for (const p of PLATES.slice(0, 3)) { assert.equal(PLATES[s.plate].id, p.id); for (const hz of p.tones) assert.equal(run(s, 12, still(hz)).e, 'found'); assert.ok(plateDone(s)); nextPlate(s); }
  const r = run(s, 40, { held: true, y: 0.9, speed: 0 }); assert.equal(r.e, 'end'); assert.ok(r.t > 14);
  nextPlate(s); assert.equal(s.plate, 0); assert.equal(s.found.length, 0);
});
