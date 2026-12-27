import type { Vec3 } from './math';

/** Índices de material usados pelo shader: cada um vira uma cor da paleta da nave. */
export const MAT = { primary: 0, secondary: 1, dark: 2, glow: 3, glass: 4 } as const;
export interface Glow { p: Vec3; r: number }
export interface MeshData { pos: number[]; nrm: number[]; out: number[]; mat: number[]; idx: number[]; glows: Glow[] }

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a: number[]): number[] => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export interface LatheOpts { c?: Vec3; s?: [number, number]; n?: number; mat?: number; capA?: number; capB?: number; seg?: number }

/** Construtor de malhas procedurais. Eixo da nave: +Z nariz, +Y cima, +X direita. Todas as faces saem com normal para fora. */
export class MB {
  pos: number[] = []; mat: number[] = []; idx: number[] = []; glows: Glow[] = [];

  vert(x: number, y: number, z: number, m: number): number { this.pos.push(x, y, z); this.mat.push(m); return this.mat.length - 1; }
  private p(i: number): Vec3 { return [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; }

  /** Sólido de revolução ao longo de +Z (perfil [z, raio] em ordem crescente de z); n>2 deixa a seção mais "quadrada". */
  lathe(pr: readonly (readonly [number, number])[], o: LatheOpts = {}): this {
    const S = o.seg ?? 16, c = o.c ?? [0, 0, 0], s = o.s ?? [1, 1], e = 2 / (o.n ?? 2), m = o.mat ?? 0, R: number[][] = [];
    for (const [z, r] of pr) {
      const q: number[] = [];
      for (let j = 0; j < S; j++) {
        const a = (j / S) * Math.PI * 2, co = Math.cos(a), si = Math.sin(a);
        q.push(this.vert(c[0] + r * s[0] * Math.sign(co) * Math.abs(co) ** e, c[1] + r * s[1] * Math.sign(si) * Math.abs(si) ** e, c[2] + z, m));
      }
      R.push(q);
    }
    for (let k = 0; k < R.length - 1; k++) for (let j = 0; j < S; j++) {
      const a = R[k][j], b = R[k][(j + 1) % S], cc = R[k + 1][j], d = R[k + 1][(j + 1) % S];
      this.idx.push(a, b, cc, b, d, cc);
    }
    const cap = (ring: number[], z: number, cm: number, up: boolean): void => {
      const ce = this.vert(c[0], c[1], c[2] + z, cm);
      const rv = ring.map((i) => { const p = this.p(i); return this.vert(p[0], p[1], p[2], cm); });
      for (let j = 0; j < S; j++) { const p = rv[j], q = rv[(j + 1) % S]; if (up) this.idx.push(ce, p, q); else this.idx.push(ce, q, p); }
    };
    if (o.capA !== undefined) cap(R[0], pr[0][0], o.capA, false);
    if (o.capB !== undefined) cap(R[R.length - 1], pr[pr.length - 1][0], o.capB, true);
    return this;
  }

  ellipsoid(c: Vec3, r: Vec3, m: number): this {
    return this.lathe(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI - Math.PI / 2; return [Math.sin(a) * r[2], Math.cos(a)] as [number, number]; }), { c, s: [r[0], r[1]], mat: m });
  }

  /** Prisma convexo: 4 pares [baixo, cima] em laço (planta vista de cima). */
  slab(pr: readonly (readonly [Vec3, Vec3])[], m: number): this {
    const p = [...pr.map((x) => x[0]), ...pr.map((x) => x[1])];
    const ce = [0, 1, 2].map((i) => p.reduce((a, v) => a + v[i], 0) / 8);
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
      const [a, b, c, d] = f.map((i) => p[i]);
      const n = cross(sub(b, a), sub(c, a));
      const mid = [0, 1, 2].map((i) => (a[i] + b[i] + c[i] + d[i]) / 4 - ce[i]);
      const o = f.map((i) => this.vert(p[i][0], p[i][1], p[i][2], m));
      if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] > 0) this.idx.push(o[0], o[1], o[2], o[0], o[2], o[3]);
      else this.idx.push(o[0], o[2], o[1], o[0], o[3], o[2]);
    }
    return this;
  }

  /** Caixa alinhada aos eixos (centro, meia-medida). */
  box(c: Vec3, h: Vec3, m: number): this {
    const q = (sx: number, sz: number): [Vec3, Vec3] => [[c[0] + sx * h[0], c[1] - h[1], c[2] + sz * h[2]], [c[0] + sx * h[0], c[1] + h[1], c[2] + sz * h[2]]];
    return this.slab([q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)], m);
  }

  /** Anel no plano XY (eixo Z). */
  torus(c: Vec3, R: number, r: number, m: number): this {
    const U = 28, Sg = 10, g: number[][] = [];
    for (let i = 0; i < U; i++) {
      const a = (i / U) * Math.PI * 2, row: number[] = [];
      for (let j = 0; j < Sg; j++) { const b = (j / Sg) * Math.PI * 2, k = R + r * Math.cos(b); row.push(this.vert(c[0] + k * Math.cos(a), c[1] + k * Math.sin(a), c[2] + r * Math.sin(b), m)); }
      g.push(row);
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < Sg; j++) {
      const a = g[i][j], b = g[i][(j + 1) % Sg], d = g[(i + 1) % U][j], e = g[(i + 1) % U][(j + 1) % Sg];
      this.idx.push(a, d, b, b, d, e);
    }
    return this;
  }

  glow(p: Vec3, r: number): this { this.glows.push({ p, r }); return this; }

  finish(): MeshData {
    const N = this.mat.length, n = new Array<number>(N * 3).fill(0);
    for (let k = 0; k < this.idx.length; k += 3) {
      const i = this.idx[k], j = this.idx[k + 1], l = this.idx[k + 2];
      const f = cross(sub(this.p(j), this.p(i)), sub(this.p(l), this.p(i)));
      for (const v of [i, j, l]) { n[v * 3] += f[0]; n[v * 3 + 1] += f[1]; n[v * 3 + 2] += f[2]; }
    }
    const nr: number[] = [], acc = new Map<string, number[]>(), key = (i: number): string => this.p(i).map((x) => Math.round(x * 400)).join();
    for (let i = 0; i < N; i++) {
      const v = nrm([n[i * 3], n[i * 3 + 1], n[i * 3 + 2]]);
      nr.push(...v);
      const k = key(i), a = acc.get(k) ?? [0, 0, 0];
      acc.set(k, [a[0] + v[0], a[1] + v[1], a[2] + v[2]]);
    }
    const out: number[] = [];
    for (let i = 0; i < N; i++) out.push(...nrm(acc.get(key(i))!));
    return { pos: this.pos, nrm: nr, out, mat: this.mat, idx: this.idx, glows: this.glows };
  }
}

// ---- utilidades sobre malhas prontas
export function merge(...ms: MeshData[]): MeshData {
  const o: MeshData = { pos: [], nrm: [], out: [], mat: [], idx: [], glows: [] };
  for (const m of ms) {
    const base = o.mat.length;
    for (const k of ['pos', 'nrm', 'out', 'mat'] as const) for (const v of m[k]) o[k].push(v);
    for (const i of m.idx) o.idx.push(i + base);
    o.glows.push(...m.glows);
  }
  return o;
}

/** Escala e depois translada. Escala negativa espelha (e inverte o enrolamento para manter as faces para fora). */
export function transform(m: MeshData, t: Vec3, s: Vec3 = [1, 1, 1]): MeshData {
  const pos = m.pos.map((v, i) => v * s[i % 3] + t[i % 3]);
  const fix = (a: number[]): number[] => { const o: number[] = []; for (let i = 0; i < a.length; i += 3) o.push(...nrm([a[i] * Math.sign(s[0]), a[i + 1] * Math.sign(s[1]), a[i + 2] * Math.sign(s[2])])); return o; };
  const idx = m.idx.slice();
  if (s[0] * s[1] * s[2] < 0) for (let i = 0; i < idx.length; i += 3) { const x = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = x; }
  return { pos, nrm: fix(m.nrm), out: fix(m.out), mat: m.mat.slice(), idx, glows: m.glows.map((g) => ({ p: [g.p[0] * s[0] + t[0], g.p[1] * s[1] + t[1], g.p[2] * s[2] + t[2]] as Vec3, r: g.r })) };
}
export const withMirror = (m: MeshData): MeshData => merge(m, transform(m, [0, 0, 0], [-1, 1, 1]));

export function bounds(m: MeshData): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.pos.length; i++) { const a = i % 3; min[a] = Math.min(min[a], m.pos[i]); max[a] = Math.max(max[a], m.pos[i]); }
  return { min, max };
}
export const triCount = (m: MeshData): number => m.idx.length / 3;
/** Volume com sinal: positivo quando as faces apontam para fora (teste de sanidade do enrolamento). */
export function signedVolume(m: MeshData): number {
  let v = 0;
  const P = (i: number): Vec3 => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
  for (let k = 0; k < m.idx.length; k += 3) { const a = P(m.idx[k]), b = P(m.idx[k + 1]), c = P(m.idx[k + 2]), x = cross(b, c); v += (a[0] * x[0] + a[1] * x[1] + a[2] * x[2]) / 6; }
  return v;
}
