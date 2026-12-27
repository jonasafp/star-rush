import { getPart } from '../data/catalog';
import type { Vec3 } from './math';
import { MAT, MB, merge, transform, withMirror, type MeshData } from './mesh';

const { primary: P, secondary: S, dark: D, glow: G, glass: GL } = MAT;
const sm = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Aleta vertical: base do z frontal ao traseiro, subindo h, inclinada para trás em "rake". */
const fin = (b: MB, x: number, zf: number, zb: number, y0: number, h: number, rake: number, m: number, th = 0.04): void => {
  const p = (z: number, y: number): [Vec3, Vec3] => [[x - th, y, z], [x + th, y, z]];
  b.slab([p(zf, y0), p(zb, y0), p(zb - rake * 0.3, y0 + h), p(zf - rake, y0 + h)], m);
};

// ---------------------------------------------------------------- corpo
function fuselage(o: { L: number; w: number; h: number; nose: number; zc: number; intakes: boolean }): MeshData {
  const b = new MB(), { L, w, h, nose, zc } = o;
  const R = (t: number): number => (0.62 + 0.38 * sm(0, 0.35, t)) * (1 - 0.97 * sm(nose, 1, t) ** 1.25);
  b.lathe(Array.from({ length: 29 }, (_, k) => [(k / 28 - 0.5) * L + zc, Math.max(0.03, R(k / 28))] as [number, number]), { s: [w, h], n: 2.7, mat: P, capA: D, capB: P });
  b.box([0, h * 0.78, zc - L * 0.08], [0.07, 0.09, L * 0.26], S); // espinha dorsal
  if (o.intakes) for (const sx of [-1, 1]) b.box([sx * w, -h * 0.05, zc - L * 0.02], [0.07, 0.12, L * 0.12], D); // entradas de ar
  for (const sx of [-1, 1]) b.box([sx * w * 0.98, h * 0.1, zc + L * 0.28], [0.025, 0.03, L * 0.12], G); // faixa de luz
  return b.finish();
}

// ---------------------------------------------------------------- asas (um lado, depois espelha)
interface WingO { xin: number; span: number; rc: number; tc: number; sweep: number; z0: number; y0: number; rise: number; th: number; tip: 'fin' | 'blade' }
function wings(o: WingO): MeshData {
  const b = new MB(), N = 8;
  const LE = (u: number): number => o.z0 + o.rc / 2 - o.sweep * u, CH = (u: number): number => o.rc * (1 - u) + o.tc * u;
  const Y = (u: number): number => o.y0 + o.rise * u * u, T = (u: number): number => o.th * (1 - 0.7 * u) + 0.02;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N;
    const pt = (u: number, lead: boolean): [Vec3, Vec3] => { const x = o.xin + o.span * u, z = LE(u) - (lead ? 0 : CH(u)), y = Y(u), t = T(u); return [[x, y - t / 2, z], [x, y + t / 2, z]]; };
    b.slab([pt(u0, true), pt(u0, false), pt(u1, false), pt(u1, true)], P);
    const bd = (u: number, f: number): [Vec3, Vec3] => { const x = o.xin + o.span * u, z = LE(u) - CH(u) * f, y = Y(u) + T(u) / 2; return [[x, y - 0.005, z], [x, y + 0.012, z]]; };
    b.slab([bd(u0, 0), bd(u0, 0.16), bd(u1, 0.16), bd(u1, 0)], S); // faixa no bordo de ataque
  }
  const xt = o.xin + o.span, zf = LE(1), zb = LE(1) - CH(1), yb = Y(1);
  if (o.tip === 'fin') {
    fin(b, xt, zf, zb, yb, 0.85, 0.35, P, 0.04);
    b.box([xt, yb + 0.87, zf - 0.32], [0.05, 0.05, 0.1], G).glow([xt, yb + 0.87, zf - 0.32], 0.2);
  } else {
    b.box([xt - 0.1, yb, (zf + zb) / 2], [0.12, 0.05, Math.max(0.2, (zf - zb) / 2)], G).glow([xt, yb, zb], 0.25);
  }
  return withMirror(b.finish());
}

// ---------------------------------------------------------------- motores
function engine(o: { n: number; r: number; len: number; gap: number; z: number; fins?: boolean }): MeshData {
  const b = new MB(), { r, len: L } = o;
  for (let i = 0; i < o.n; i++) {
    const x = (i - (o.n - 1) / 2) * o.gap, c: Vec3 = [x, 0, o.z];
    b.lathe([[-L, r], [-0.75 * L, 0.88 * r], [-0.35 * L, r], [0, 0.8 * r]], { c, mat: D, capA: G, seg: 20 });
    b.lathe([[-L - 0.01, 1.07 * r], [-L + 0.32 * r, 1.07 * r]], { c, mat: S, seg: 20 });
    b.glow([x, 0, o.z - L - 0.1], r * 2.3);
    if (o.fins) { b.box([x, r * 1.2, o.z - L * 0.5], [0.03, 0.22, L * 0.3], P); b.box([x, -r * 1.2, o.z - L * 0.5], [0.03, 0.22, L * 0.3], P); }
  }
  return b.finish();
}
function thrusters(o: { x: number; y: number; z: number; len: number; r: number }): MeshData {
  const b = new MB(), { r, len: L } = o, c: Vec3 = [o.x, o.y, o.z];
  b.lathe([[-L, r], [-0.6 * L, 0.85 * r], [0, 0.55 * r]], { c, mat: D, capA: G });
  b.lathe([[-L - 0.01, 1.1 * r], [-L + 0.25 * r * 2, 1.1 * r]], { c, mat: S });
  b.glow([o.x, o.y, o.z - L - 0.05], r * 3);
  return withMirror(b.finish());
}

// ---------------------------------------------------------------- cabine, reator, equipamentos
function cockpit(c: Vec3, r: Vec3): MeshData {
  const b = new MB();
  b.ellipsoid(c, r, GL).box([c[0], c[1] - r[1] * 0.6, c[2]], [r[0] * 1.05, 0.05, r[2] * 0.9], S);
  return b.finish();
}
function reactor(o: { r: number; ring: boolean; y: number; z: number }): MeshData {
  const b = new MB(), { r } = o;
  b.ellipsoid([0, o.y, o.z], [r * 1.1, r * 0.8, r * 1.6], D).ellipsoid([0, o.y + r * 0.45, o.z], [r * 0.6, r * 0.6, r * 0.6], G).glow([0, o.y + r * 0.45, o.z], r * 2.6);
  if (o.ring) b.torus([0, o.y, o.z], r * 1.35, 0.04, S);
  return b.finish();
}
const stabilizer = (): MeshData => { const b = new MB(); fin(b, 0.45, -2.2, -3.6, 0.18, 0.8, 0.7, P); b.glow([0.45, 0.98, -3.0], 0.18); return withMirror(b.finish()); };
const shield = (): MeshData => new MB().ellipsoid([0, 0.42, -1.9], [0.34, 0.2, 0.6], D).ellipsoid([0, 0.55, -1.9], [0.2, 0.1, 0.4], G).glow([0, 0.6, -1.9], 0.5).finish();
const capacitor = (): MeshData => {
  const b = new MB();
  b.lathe([[-0.9, 0.12], [-0.7, 0.14], [0.7, 0.14], [0.9, 0.12]], { c: [0.5, 0.42, -1.6], mat: D, capA: G, capB: G });
  b.lathe([[-0.05, 0.16], [0.05, 0.16]], { c: [0.5, 0.42, -1.6], mat: S }).glow([0.5, 0.42, -2.5], 0.25);
  return withMirror(b.finish());
};

const WINGS: Record<string, WingO> = {
  delta: { xin: 0.4, span: 3.7, rc: 4.3, tc: 0.9, sweep: 2.9, z0: -0.3, y0: -0.05, rise: 0.3, th: 0.22, tip: 'fin' },
  wide: { xin: 0.4, span: 4.5, rc: 3.2, tc: 1.7, sweep: 0.9, z0: 0.0, y0: -0.02, rise: 0.1, th: 0.2, tip: 'fin' },
  blade: { xin: 0.4, span: 4.4, rc: 2.8, tc: 0.45, sweep: 4.2, z0: -0.5, y0: -0.04, rise: 0.0, th: 0.16, tip: 'blade' },
};

/** Modelos procedurais temporários, em coordenadas da nave. Trocar por GLB depois mantém as mesmas chaves (modelId). */
const BUILDERS: Record<string, () => MeshData> = {
  'fuselage/standard': () => fuselage({ L: 9.2, w: 0.62, h: 0.4, nose: 0.62, zc: 0.1, intakes: true }),
  'fuselage/light': () => fuselage({ L: 9.8, w: 0.5, h: 0.34, nose: 0.55, zc: 0.2, intakes: false }),
  'wings/delta': () => wings(WINGS.delta), 'wings/wide': () => wings(WINGS.wide), 'wings/blade': () => wings(WINGS.blade),
  'engines/ion': () => engine({ n: 1, r: 0.62, len: 2.3, gap: 0, z: -3.3 }),
  'engines/eco': () => engine({ n: 2, r: 0.38, len: 2.0, gap: 1.0, z: -3.3 }),
  'engines/plasma': () => engine({ n: 1, r: 0.8, len: 2.6, gap: 0, z: -3.2, fins: true }),
  'thrusters/maneuver': () => thrusters({ x: 0.95, y: -0.12, z: -1.4, len: 1.3, r: 0.15 }),
  'thrusters/boost': () => thrusters({ x: 1.8, y: -0.3, z: -1.8, len: 2.4, r: 0.22 }),
  'cockpit/standard': () => cockpit([0, 0.36, 1.3], [0.34, 0.3, 1.2]),
  'cockpit/aero': () => cockpit([0, 0.31, 1.5], [0.3, 0.22, 1.6]),
  'reactor/compact': () => reactor({ r: 0.28, ring: false, y: 0.36, z: -1.2 }),
  'reactor/surge': () => reactor({ r: 0.38, ring: true, y: 0.36, z: -1.2 }),
  'equipment/stabilizer': stabilizer, 'equipment/shield': shield, 'equipment/capacitor': capacitor,
};

/** Posição de cada encaixe (os modelos já vêm em coordenadas da nave; só o equipamento 2 vai para a barriga, de cabeça para baixo). */
const SOCKETS: Record<string, { t: Vec3; s: Vec3 }> = {
  equipment2: { t: [0, -0.02, 0.2], s: [1, -1, 1] },
};

const cache = new Map<string, MeshData>();
export function partMesh(modelId: string): MeshData {
  let m = cache.get(modelId);
  if (!m) {
    const build = BUILDERS[modelId];
    if (!build) throw new Error(`modelo desconhecido: ${modelId}`);
    m = build();
    cache.set(modelId, m);
  }
  return m;
}
export const hasModel = (modelId: string): boolean => modelId in BUILDERS;

export interface Fitted { slotId: string; defId: string }
/** Monta a nave: cada peça entra no seu encaixe. Trocar peças = trocar a lista; não existe "modelo da nave" pronto. */
export function assembleShip(parts: readonly Fitted[]): MeshData {
  const ms: MeshData[] = [];
  for (const { slotId, defId } of parts) {
    const def = getPart(defId);
    if (!def) continue;
    const sock = SOCKETS[slotId];
    const m = partMesh(def.modelId);
    ms.push(sock ? transform(m, sock.t, sock.s) : m);
  }
  return merge(...ms);
}
export const partOnly = (defId: string): MeshData => partMesh(getPart(defId)!.modelId);
