import { PLATES, create, step, nextPlate, plateDone, beat, hint, heightOf } from './model.js';
import { EDGE, FIELDS, morph, sample } from './plates.js';
import { Sand } from './sand.js';
import { Sound } from './sound.js';

// Neljä huonetta aamusta yöhön: seinä, levy, levyn reuna, hiekka, teksti
const ROOMS = [
  { wall: [217, 207, 190], low: [186, 171, 150], plate: [30, 41, 42], rim: [120, 134, 130], sand: [245, 229, 190], ink: [52, 48, 42] },
  { wall: [205, 137, 104], low: [166, 98, 70], plate: [43, 27, 25], rim: [150, 104, 88], sand: [250, 226, 196], ink: [48, 24, 17] },
  { wall: [94, 126, 142], low: [57, 84, 101], plate: [16, 25, 34], rim: [108, 138, 152], sand: [226, 236, 232], ink: [240, 246, 244] },
  { wall: [27, 32, 48], low: [14, 17, 28], plate: [176, 141, 84], rim: [226, 198, 146], sand: [36, 26, 18], ink: [231, 220, 196] },
];
const TEXT = {
  fi: { touch: 'kosketa', glide: 'liu’uta hitaasti', ease: 'hellitä', rest: 'lepää', stay: 'jatka', found: 'Kuvio löytyi', plate: 'Uusi levy', end: 'Levy lepää', on: 'Laita ääni päälle', off: 'Mykistä ääni', info: 'Tietoa', board: 'Soiva levy. Pidä välilyönti pohjassa ja etsi sävel nuolilla ylös ja alas.' },
  en: { touch: 'touch', glide: 'glide slowly', ease: 'ease off', rest: 'rest', stay: 'stay', found: 'Figure found', plate: 'A new plate', end: 'The plate rests', on: 'Turn sound on', off: 'Mute sound', info: 'About', board: 'A sounding plate. Hold the space bar and find the tone with the up and down arrows.' },
};
const $ = (q) => document.querySelector(q), rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const store = { get: (k) => { try { return localStorage.getItem('resonance-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('resonance-' + k, v); } catch { /* yksityinen selaus */ } } };
const canvas = $('#stage'), ctx = canvas.getContext('2d'), word = $('#word'), live = $('#live'), calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lang = store.get('lang') || ((navigator.language || 'fi').startsWith('fi') ? 'fi' : 'en');

const s = create(), sound = new Sound(), sand = new Sand(matchMedia('(pointer: coarse)').matches ? 6500 : 9000);
const input = { held: false, y: 0.3, speed: 0 }, keys = { dir: 0 };
let W = 0, H = 0, D = 1, R = 0, cx = 0, cy = 0, turn = 0, age = 0, finale = 0, change = null, grid, gridKey = '', last = 0, said = '';
const etched = document.createElement('canvas'), ec = etched.getContext('2d'); // löydetyt kuviot jäävät levyyn painettuina

function resize() {
  D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; canvas.width = W * D; canvas.height = H * D;
  R = Math.min(W * 0.46, H * 0.36); cx = W / 2; cy = H * 0.5;
}
etched.width = etched.height = 900;

// Pystysuunta on sävel. Reunoille jää tilaa, jotta koko ala mahtuu peukalon alle.
const toY = (py) => 1 - (py - H * 0.1) / (H * 0.8), toPy = (y) => H * 0.1 + (1 - y) * H * 0.8;
let trail = null;
const point = (e) => {
  const now = performance.now();
  if (trail) { const dt = Math.max(8, now - trail.t) / 1000; input.speed = Math.max(input.speed * 0.6, Math.hypot(e.clientX - trail.x, e.clientY - trail.y) / H / dt * 0.5); }
  trail = { x: e.clientX, y: e.clientY, t: now }; input.y = toY(e.clientY);
};
const begin = () => { sound.start(); input.held = true; };
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); trail = null; point(e); begin(); });
canvas.addEventListener('pointermove', (e) => { if (input.held && trail) point(e); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { input.held = false; trail = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) begin(); }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); keys.dir = e.key === 'ArrowUp' ? 1 : -1; }
});
canvas.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') input.held = false; if (e.key.startsWith('Arrow')) keys.dir = 0; });
canvas.addEventListener('blur', () => { keys.dir = 0; if (!trail) input.held = false; });

const kind = () => PLATES[s.plate].id;
function pattern() { // lähin etsitty kuvio; lasketaan vain, kun se vaihtuu
  const id = kind(), i = s.target ? PLATES[s.plate].tones.indexOf(s.target) : 0, key = id + i;
  if (key !== gridKey) { grid = sample(FIELDS[id][i]); gridKey = key; }
}
function etch() {
  const m = etched.width / 2; ec.fillStyle = rgb(ROOMS[s.plate].rim, 0.34);
  for (let i = 0; i < sand.n; i += 2) ec.fillRect(m + sand.x[i] * m, m + sand.y[i] * m, 2.4, 2.4);
}
function say(t) { live.textContent = ''; requestAnimationFrame(() => { live.textContent = t; }); }
function found() { sound.keep(s.target); etch(); navigator.vibrate?.([40, 40, 80]); age = 0; say(`${TEXT[lang].found} ${s.found.length}/${PLATES[s.plate].tones.length}`); if (plateDone(s)) change = { t: -2.2, from: s.plate }; }

function advance(dt) {
  if (change) {
    const before = change.t; change.t += dt;
    if (before < 0 && change.t >= 0) { sound.clear(); nextPlate(s); change.to = s.plate; ec.clearRect(0, 0, 900, 900); turn = 0; say(TEXT[lang].plate); }
    if (change.t > 2.4) change = null;
  }
  if (keys.dir) { input.y = Math.min(1, Math.max(0, input.y + keys.dir * dt * 0.07)); input.speed = 0.08; }
  input.speed *= 0.02 ** (dt * 2.2);
  const quiet = change && change.t > -9, event = step(s, quiet ? { ...input, held: false } : input, dt);
  if (event === 'found') found();
  if (event === 'end') { finale = 0.001; [432, 528, 648, 864].forEach((hz) => sound.keep(hz)); navigator.vibrate?.([80, 60, 160]); say(TEXT[lang].end); }
  if (finale) { finale += dt; if (finale > 11) { finale = 0; change = { t: -0.01, from: 3 }; } }
  if (PLATES[s.plate].turns && !calmMotion.matches) turn += dt * 0.05;
  age += dt; pattern();
}

function plateEdge() {
  if (!change || change.t < 0) return EDGE[kind()];
  const t = Math.min(1, change.t / 1.6); return morph(EDGE[PLATES[change.from].id], EDGE[PLATES[change.to].id], t * t * (3 - 2 * t));
}
function room() {
  if (!change || change.t < 0) return ROOMS[s.plate];
  const a = ROOMS[change.from], b = ROOMS[change.to], t = Math.min(1, change.t / 2.2), r = {}; for (const k in a) r[k] = mix(a[k], b[k], t); return r;
}
function outline(edge, r) {
  ctx.beginPath(); for (let i = 0; i <= 240; i++) { const a = (i / 240) * Math.PI * 2 - Math.PI / 2, d = edge(a) * r; ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.closePath();
}
// Kieli kulkee sormen korkeudella ja heiluu huojunnan tahdissa: sävelen osumisen näkee myös ilman ääntä
function wire(c, now) {
  if (!s.held || PLATES[s.plate].still) return;
  const y = toPy(heightOf(s.tone)), b = beat(s), swing = calmMotion.matches ? 0 : Math.min(9, b * 0.9) * Math.sin(now / 1000 * Math.min(9, b) * 6.28);
  ctx.beginPath(); for (let x = 0; x <= W + 12; x += 12) ctx.lineTo(x, y + swing * Math.sin((x / W) * Math.PI * 3));
  ctx.strokeStyle = rgb(c.ink, 0.45); ctx.lineWidth = 3 + s.near; ctx.stroke(); // tumma reuna erottaa kielen vaaleasta seinästä
  ctx.strokeStyle = rgb(c.sand, 0.6 + 0.4 * s.near); ctx.lineWidth = 1 + s.near; ctx.stroke();
}

function draw(now) {
  const c = room(), edge = plateEdge(), order = s.held ? s.near : 0;
  ctx.setTransform(D, 0, 0, D, 0, 0);
  const wall = ctx.createLinearGradient(0, 0, W * 0.4, H); wall.addColorStop(0, rgb(c.wall)); wall.addColorStop(1, rgb(c.low)); ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(turn);
  ctx.save(); ctx.shadowColor = 'rgba(10,8,6,.55)'; ctx.shadowBlur = R * 0.22 * D; ctx.shadowOffsetX = R * 0.05 * D; ctx.shadowOffsetY = R * 0.12 * D; outline(edge, R); ctx.fillStyle = rgb(c.plate); ctx.fill(); ctx.restore();
  const sheen = ctx.createLinearGradient(-R, -R, R, R); sheen.addColorStop(0, 'rgba(255,255,255,.13)'); sheen.addColorStop(0.45, 'rgba(255,255,255,.02)'); sheen.addColorStop(1, 'rgba(0,0,0,.22)'); outline(edge, R); ctx.fillStyle = sheen; ctx.fill();
  ctx.strokeStyle = rgb(c.rim, 0.75); ctx.lineWidth = 1.5; ctx.stroke();
  if (order > 0.3 && !calmMotion.matches) { ctx.strokeStyle = rgb(c.rim, 0.35 * order); outline(edge, R * (1 + 0.012 * order * Math.sin(now / 21))); ctx.stroke(); } // levy värähtelee
  const fade = change ? Math.max(0, change.t < 0 ? 1 : 1 - change.t * 2) : 1;
  ctx.globalAlpha = fade; ctx.drawImage(etched, -R, -R, R * 2, R * 2); ctx.globalAlpha = 1;
  const g = R > 260 ? 1.5 : 1.25; ctx.fillStyle = rgb(c.sand, 0.92);
  for (let i = 0; i < sand.n; i++) ctx.fillRect(sand.x[i] * R - g / 2, sand.y[i] * R - g / 2, g, g);
  if (!PLATES[s.plate].still) [0, 1, 2].forEach((i) => { // kolme kiinnityspistettä syttyy löydettyjen kuvioiden mukana
    const a = -Math.PI / 2 + { triangle: i * 120, hexagon: i * 120, star: [0, 144, 216][i] }[kind()] * Math.PI / 180, d = edge(a) * R * 0.86, lit = i < s.found.length;
    ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.022, 0, 7); ctx.fillStyle = lit ? rgb(c.sand) : rgb(c.rim, 0.45); ctx.fill();
    if (lit) { ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, R * (0.045 + (i === s.found.length - 1 ? Math.max(0, 1.4 - age) * 0.09 : 0)), 0, 7); ctx.strokeStyle = rgb(c.sand, 0.7); ctx.lineWidth = 1; ctx.stroke(); }
  });
  ctx.restore(); wire(c, now);
  const h = change ? '' : finale ? (finale > 3 ? 'end' : '') : hint(s);
  if (h !== said) { said = h; word.classList.toggle('show', !!h); if (h) { word.textContent = TEXT[lang][h]; if (h !== 'touch') say(TEXT[lang][h]); } }
  document.documentElement.style.setProperty('--ink', rgb(c.ink));
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  advance(dt);
  const moving = Math.min(1, input.speed * 5), edge = plateEdge(), loose = change && change.t > 0;
  if (loose) sand.step(grid, edge, 0, 1.6, dt);
  else if (s.held || finale) sand.step(grid, edge, finale ? 1 : s.near, calmMotion.matches ? 0.12 : 0.25 * (1 - s.near) + moving, dt);
  // Viimeinen levy hengittää: 5,5 sekuntia sisään ja 5,5 ulos
  sound.update(s, PLATES[s.plate].still ? 0.7 + 0.3 * Math.sin(now / 1000 * Math.PI / 5.5) : 1);
  draw(now); requestAnimationFrame(frame);
}

function setLang(l) {
  lang = l; store.set('lang', l); document.documentElement.lang = l; said = null;
  document.querySelectorAll('[data-fi]').forEach((e) => { e.innerHTML = e.dataset[l]; });
  canvas.setAttribute('aria-label', TEXT[l].board); $('#info').setAttribute('aria-label', TEXT[l].info); setMute(sound.muted);
}
function setMute(on) { sound.mute(on); store.set('muted', on ? '1' : ''); const b = $('#mute'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? TEXT[lang].on : TEXT[lang].off); }
$('#mute').addEventListener('click', () => setMute(!sound.muted));
$('#info').addEventListener('click', () => $('#about').showModal());
$('#about').addEventListener('click', (e) => { if (e.target === e.currentTarget || e.target.closest('[data-close]')) e.currentTarget.close(); });
$('#lang').addEventListener('click', () => setLang(lang === 'fi' ? 'en' : 'fi'));
addEventListener('resize', resize);

sound.muted = store.get('muted') === '1';
resize(); setLang(lang); pattern(); sand.scatter(EDGE.triangle); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
