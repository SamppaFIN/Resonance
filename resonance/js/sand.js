import { N } from './plates.js';

// Hiekka: jokainen jyvä vierii kohti paikkaa, jossa levy ei liiku. Epävireessä levy vain ravistelee sitä.
export class Sand {
  constructor(count) { this.n = count; this.x = new Float32Array(count); this.y = new Float32Array(count); this.pace = Float32Array.from({ length: count }, () => 0.35 + Math.random() * 1.3); }
  scatter(edge) {
    for (let i = 0; i < this.n; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * edge(a) * 0.95; this.x[i] = Math.cos(a) * r; this.y[i] = Math.sin(a) * r; }
  }
  // grid: kuvio ruudukkona, order 0–1: kuinka hyvin sävel osuu, shake 0–1: ravistelu
  step(grid, edge, order, shake, dt) {
    const f = Math.min(3, dt * 60), pull = order * order * 0.075 * f, jolt = (shake * 0.011 + order * 0.0022) * f, { u, gx, gy } = grid;
    for (let i = 0; i < this.n; i++) {
      let x = this.x[i], y = this.y[i];
      const k = Math.round((y + 1) * 0.5 * (N - 1)) * N + Math.round((x + 1) * 0.5 * (N - 1)), a = gx[k], b = gy[k], g = u[k] / (a * a + b * b + 1.5), p = pull * this.pace[i];
      x += (Math.random() - 0.5) * jolt - a * g * p; y += (Math.random() - 0.5) * jolt - b * g * p;
      const r = Math.hypot(x, y), max = edge(Math.atan2(y, x)) * 0.97;
      if (r > max) { x *= max / r; y *= max / r; }
      this.x[i] = x; this.y[i] = y;
    }
  }
}
