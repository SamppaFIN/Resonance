// Resonancen säännöt ilman selainta: mikä sävel soi, milloin se tarttuu levyyn ja milloin kuvio on valmis.
// Idea: kuviota ei saa pakottamalla. Kun sormi on lähellä oikeaa säveltä ja pysähtyy, sävel hakeutuu perille itse.

export const LOW = 330, HIGH = 1100; // soittimen ala, Hz
export const CATCH = 90; // näin monen sentin päästä levy tarttuu säveleen
export const PLATES = [
  { id: 'triangle', tones: [432, 528, 963] },
  { id: 'hexagon', tones: [396, 639, 852] },
  { id: 'star', tones: [417, 528, 741], turns: true },
  { id: 'circle', tones: [432], still: true }, // viimeinen: pelkkä paikallaan olo riittää
];
const CALM = 1.8, HOLD = 3.5, LAST = 16; // sekuntia: rauhoittuminen, kuvion valmistuminen, viimeinen levy

export const toneAt = (y) => LOW * (HIGH / LOW) ** Math.min(1, Math.max(0, y));
export const heightOf = (tone) => Math.log(tone / LOW) / Math.log(HIGH / LOW);
export const cents = (a, b) => 1200 * Math.log2(a / b);

export const create = () => ({ plate: 0, found: [], held: false, tone: toneAt(0.3), target: null, near: 0, calm: 0, lock: 0, restless: 0, dropped: false, done: false });

// Yksi askel. input: { held, y: 0 (alhaalla) – 1 (ylhäällä), speed: liike ruudun korkeuksina sekunnissa }
// Palauttaa 'found', kun kuvio valmistuu, 'end' viimeisen levyn jälkeen, muuten null.
export function step(s, input, dt) {
  const plate = PLATES[s.plate];
  if (s.held && !input.held && s.lock > 0.05) s.dropped = true;
  if (input.held && s.calm > 0.6) s.dropped = false;
  s.held = input.held;
  if (s.done) return null;
  if (!s.held) { // irrottaminen ei nollaa mitään, se vain hiipuu
    s.calm = Math.max(0, s.calm - dt); s.lock = Math.max(0, s.lock - dt / 6); s.near = Math.max(0, s.near - dt); s.restless = 0;
    return null;
  }
  const moving = input.speed > 0.035;
  s.calm = moving ? Math.max(0, s.calm - dt * (1 + input.speed * 12)) : Math.min(1, s.calm + dt / CALM);
  s.restless = moving ? s.restless + dt : Math.max(0, s.restless - dt * 2);

  if (plate.still) {
    s.target = plate.tones[0]; s.tone = s.target; s.near = s.calm;
    s.lock = s.calm === 1 ? s.lock + dt / LAST : Math.max(0, s.lock - dt / 8);
    if (s.lock < 1) return null;
    s.done = true; s.found.push(0); return 'end';
  }
  const raw = toneAt(input.y), left = plate.tones.map((t, i) => i).filter((i) => !s.found.includes(i));
  const i = left.reduce((a, b) => (Math.abs(cents(raw, plate.tones[b])) < Math.abs(cents(raw, plate.tones[a])) ? b : a));
  const off = cents(raw, plate.tones[i]), caught = Math.abs(off) < CATCH;
  const pull = caught ? 1 - (1 - s.calm) ** 2 : 0, rest = off * (1 - pull);
  s.target = plate.tones[i]; s.tone = s.target * 2 ** (rest / 1200);
  s.near = 1 / (1 + (rest / 30) ** 2);
  s.lock = caught && s.calm === 1 ? s.lock + dt / HOLD : Math.max(0, s.lock - dt / 3);
  if (s.lock < 1) return null;
  s.lock = 0; s.calm = 0; s.found.push(i); return 'found';
}

export const plateDone = (s) => s.found.length === PLATES[s.plate].tones.length;
export function nextPlate(s) { const done = s.done; Object.assign(s, create(), { plate: done ? 0 : s.plate + 1 }); }
// Huojunta: kahden lähekkäisen sävelen ero kuuluu sykkeenä, joka hidastuu, kun ne kohtaavat
export const beat = (s) => (s.target && s.held ? Math.abs(s.tone - s.target) : 0);

// Yksi sana kerrallaan, ja vain silloin, kun siitä on apua
export function hint(s) {
  if (s.dropped && !s.held) return 'stay';
  if (!s.held) return s.plate === 0 && !s.found.length ? 'touch' : '';
  if (s.calm > 0.5 && s.near > 0.3) return 'rest';
  if (s.restless > 3 && s.near > 0.12) return 'ease';
  if (s.plate === 0 && !s.found.length && s.near < 0.12) return 'glide';
  return PLATES[s.plate].still && s.calm < 0.5 ? 'rest' : '';
}
