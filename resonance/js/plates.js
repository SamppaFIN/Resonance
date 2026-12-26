// Levyjen muodot ja värähtelykuviot. Koordinaatit −1…1, y alaspäin.
// Hiekka kertyy kohtiin, joissa kuvion arvo on nolla: siellä levy ei liiku (Chladnin kuviot).

const TAU = Math.PI * 2, UP = -Math.PI / 2;
// Reunan etäisyys keskipisteestä kulmassa a. Muodot ovat säteen funktioita, joten levy voi muuttua toiseksi liukumalla.
const polygon = (n) => (a) => { const w = TAU / n, t = (((a - UP) % w) + w) % w; return Math.cos(w / 2) / Math.cos(t - w / 2); };
const star = (n, inner) => (a) => { const w = Math.PI / n, t = Math.abs((((a - UP + w) % (2 * w)) + 2 * w) % (2 * w) - w); return (inner * Math.sin(w)) / (Math.sin(t) + inner * Math.sin(w - t)); };
export const EDGE = { triangle: polygon(3), hexagon: polygon(6), star: star(5, 0.56), circle: () => 0.92 };
export const morph = (a, b, t) => (k) => a(k) * (1 - t) + b(k) * t;

// Tasa-aaltojen summa: n suuntaa antaa kuviolle levyn symmetrian
const waves = (n, k, turn = 0) => (x, y) => { let s = 0; for (let i = 0; i < n; i++) { const a = UP + turn + (i * Math.PI) / n; s += Math.cos(k * (x * Math.cos(a) + y * Math.sin(a))); } return s; };
// Kolmion omat muodot kolmesta etäisyydestä sivuihin
const tri = (m, n) => (x, y) => {
  const u = (1 - 2 * y) / 3, v = (1 + y + Math.sqrt(3) * x) / 3, w = 1 - u - v, c = (a, b) => Math.cos(TAU * (m * a - n * b));
  return c(u, v) + c(v, w) + c(w, u) + c(v, u) + c(w, v) + c(u, w);
};
const plus = (f, g, k, c = 0) => (x, y) => f(x, y) + k * g(x, y) + c;
// Terälehdet: renkaita, joita kulma vetää n sakaran suuntaan
const petal = (n, k, bend) => (x, y) => { const r = Math.hypot(x, y); return Math.cos(k * r) + bend * r * Math.cos(n * (Math.atan2(y, x) - UP)); };
// Matala sävel antaa väljän kuvion, korkea tiheän
export const FIELDS = {
  triangle: [tri(1, 1), plus(tri(3, 1), tri(2, 1), 0.8), plus(tri(2, 2), tri(3, 0), 0.8)],
  hexagon: [petal(6, 9, 1.1), plus(waves(3, 14.5), waves(3, 8.4, Math.PI / 6), 1), plus(waves(3, 14.5), waves(3, 14.5, Math.PI / 6), 1)],
  star: [petal(5, 8, 1.2), petal(10, 12, 1.6), plus(waves(5, 20), waves(5, 12.4), 1)],
  circle: [(x, y) => Math.hypot(x, y) * 2],
};

// Kuvio ja sen kaltevuus ruudukkona, jotta tuhansien jyvien siirtäminen on halpaa
export const N = 192;
export function sample(field) {
  const at = (i) => (i / (N - 1)) * 2 - 1, u = new Float32Array(N * N), gx = new Float32Array(N * N), gy = new Float32Array(N * N), h = 0.004;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = at(i), y = at(j), k = j * N + i;
    u[k] = field(x, y); gx[k] = (field(x + h, y) - field(x - h, y)) / (2 * h); gy[k] = (field(x, y + h) - field(x, y - h)) / (2 * h);
  }
  return { u, gx, gy };
}
