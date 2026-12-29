import { getPart } from '../data/catalog';
import type { Vec3 } from './math';
import { MAT, MB, merge, transform, withMirror, type MeshData } from './mesh';

const { primary: P, secondary: S, dark: D, glow: G, glass: GL } = MAT;
const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Extruda um painel ao longo da normal da própria superfície (não apenas no eixo Y). */
function panel(b: MB, q: [Vec3, Vec3, Vec3, Vec3], thickness: number, material: number): void {
  const ab: Vec3 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]];
  const ac: Vec3 = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
  let n: Vec3 = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
  const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
  b.slab(q.map((p) => [[p[0] - n[0] * thickness / 2, p[1] - n[1] * thickness / 2, p[2] - n[2] * thickness / 2], [p[0] + n[0] * thickness / 2, p[1] + n[1] * thickness / 2, p[2] + n[2] * thickness / 2]] as [Vec3, Vec3]), material);
}

function fin(b: MB, x: number, zFront: number, zBack: number, y: number, height: number, rake: number, material = P): void {
  const p = (z: number, yy: number): [Vec3, Vec3] => [[x - 0.055, yy, z], [x + 0.055, yy, z]];
  b.slab([p(zFront, y), p(zBack, y), p(zBack - rake * 0.25, y + height), p(zFront - rake, y + height)], material);
}

// Casco facetado por seções. A seção superelíptica produz ombros largos e quinas controladas.
function hull(o: { length: number; width: number; height: number; nose: number; light: boolean }): MeshData {
  const b = new MB();
  const { length: L, width: W, height: H, nose } = o;
  const profile = Array.from({ length: 33 }, (_, i): [number, number] => {
    const t = i / 32; // traseira -> nariz
    const shoulder = 0.72 + 0.28 * smooth(0.02, 0.34, t);
    const taper = 1 - (1 - nose) * smooth(0.64, 1, t) ** 1.15;
    const rearCut = 0.84 + 0.16 * smooth(0, 0.16, t);
    return [(t - 0.5) * L, Math.max(0.035, shoulder * taper * rearCut)];
  });
  b.lathe(profile, { s: [W, H], n: 2.65, seg: 12, mat: P, capA: D, capB: P });

  // Lombadas laterais e carenagens de raiz das asas: volumes integrados ao casco.
  for (const side of [-1, 1]) {
    b.lathe([[-2.8, 0.34], [-2.35, 0.48], [-1.45, 0.56], [-0.45, 0.48], [0.55, 0.31]], {
      c: [side * W * 0.88, -0.015, -0.45], s: [0.72, 0.56], n: 2.4, seg: 10, mat: S, capA: D, capB: P
    });
    // Entrada de ar escura e filete energético estreito.
    b.box([side * W * 1.18, -0.025, -1.05], [0.045, 0.16, 0.56], D);
    b.box([side * W * 1.2, 0.13, -0.96], [0.025, 0.025, 0.38], G).glow([side * W * 1.2, 0.13, -0.96], 0.13);
  }

  // Espinha superior estreita, sem virar uma caixa comprida.
  b.lathe([[-2.55, 0.16], [-1.9, 0.21], [-0.65, 0.19], [0.7, 0.12], [1.55, 0.055]], {
    c: [0, H * 0.72, 0], s: [1, 0.55], n: 3.2, seg: 8, mat: S, capA: D, capB: P
  });
  // Quilha inferior e blindagem de barriga.
  b.lathe([[-2.5, 0.18], [-1.7, 0.25], [-0.4, 0.22], [0.9, 0.12]], {
    c: [0, -H * 0.72, -0.05], s: [1, 0.55], n: 2.6, seg: 8, mat: D, capA: D, capB: D
  });

  // Painéis de blindagem superiores, com espessura na normal local.
  panel(b, [[-W * 0.72, H * 0.55, 1.75], [W * 0.72, H * 0.55, 1.75], [W * 0.42, H * 0.78, 0.75], [-W * 0.42, H * 0.78, 0.75]], 0.045, S);
  panel(b, [[-W * 0.9, H * 0.35, -0.55], [W * 0.9, H * 0.35, -0.55], [W * 0.72, H * 0.55, -1.85], [-W * 0.72, H * 0.55, -1.85]], 0.055, P);
  if (!o.light) {
    panel(b, [[-W * 0.82, -H * 0.55, -0.45], [W * 0.82, -H * 0.55, -0.45], [W * 0.62, -H * 0.62, -1.9], [-W * 0.62, -H * 0.62, -1.9]], 0.05, S);
  }
  return b.finish();
}

interface WingShape { span: number; rootChord: number; tipChord: number; sweep: number; z: number; thickness: number; dihedral: number; }
function wingOne(o: WingShape): MeshData {
  const b = new MB();
  const N = 10;
  const lead = (u: number): number => o.z + o.rootChord * 0.5 - o.sweep * u;
  const chord = (u: number): number => o.rootChord * (1 - u) + o.tipChord * u;
  const y = (u: number): number => 0.015 + o.dihedral * u * u;
  const thick = (u: number): number => o.thickness * (1 - 0.78 * u) + 0.035;
  const pt = (u: number, f: number, top: boolean): Vec3 => [0.48 + o.span * u, y(u) + (top ? 1 : -1) * thick(u) / 2, lead(u) - chord(u) * f];

  // Segmentos fechados com transição contínua de corda: silhueta delta/asa manta.
  for (let i = 0; i < N; i++) {
    const a = i / N, c = (i + 1) / N;
    const pair = (u: number, f: number): [Vec3, Vec3] => [pt(u, f, false), pt(u, f, true)];
    b.slab([pair(a, 0), pair(a, 1), pair(c, 1), pair(c, 0)], P);
  }

  // Placa superior central em forma de cunha, painel azul e borda de ataque reforçada.
  panel(b, [pt(0.06, 0.10, true), pt(0.06, 0.80, true), pt(0.43, 0.70, true), pt(0.43, 0.22, true)], 0.045, S);
  panel(b, [pt(0.47, 0.16, true), pt(0.47, 0.40, true), pt(0.94, 0.28, true), pt(0.94, 0.10, true)], 0.035, S);
  panel(b, [pt(0.02, 0.02, true), pt(0.02, 0.15, true), pt(0.92, 0.07, true), pt(0.92, 0.015, true)], 0.025, D);

  // Linhas luminosas curtas nas pontas, evitando grandes blocos luminosos.
  const tipX = 0.48 + o.span * 0.91;
  const tipY = y(0.91) + thick(0.91) * 0.52;
  b.box([tipX, tipY, lead(0.91) - chord(0.91) * 0.19], [0.045, 0.025, 0.22], G);
  b.glow([tipX, tipY, lead(0.91) - chord(0.91) * 0.19], 0.18);
  fin(b, 0.48 + o.span, lead(1), lead(1) - chord(1), y(1), 0.42, 0.24, S);
  return b.finish();
}
function wings(o: WingShape): MeshData { return withMirror(wingOne(o)); }

function engine(o: { count: number; radius: number; length: number; gap: number; z: number; y?: number }): MeshData {
  const b = new MB();
  for (let i = 0; i < o.count; i++) {
    const x = (i - (o.count - 1) / 2) * o.gap;
    const c: Vec3 = [x, o.y ?? -0.02, o.z];
    // Bocal integrado: anéis escalonados e garganta escura.
    b.lathe([[-o.length, o.radius * 0.78], [-o.length * 0.88, o.radius], [-o.length * 0.58, o.radius * 1.12], [-o.length * 0.2, o.radius * 0.92], [0, o.radius * 0.72]], { c, n: 2.3, seg: 12, mat: D, capA: D, capB: D });
    b.lathe([[-o.length - 0.07, o.radius * 0.91], [-o.length + 0.12, o.radius * 1.08]], { c, n: 2.5, seg: 12, mat: S });
    b.lathe([[-o.length - 0.10, o.radius * 0.62], [-o.length - 0.045, o.radius * 0.62]], { c, seg: 12, mat: G });
    b.glow([x, c[1], o.z - o.length - 0.12], o.radius * 2.15);
  }
  return b.finish();
}

function thrusters(o: { x: number; y: number; z: number; len: number; r: number }): MeshData {
  const b = new MB();
  for (const side of [-1, 1]) {
    const c: Vec3 = [side * o.x, o.y, o.z];
    b.lathe([[-o.len, o.r * 0.7], [-o.len * 0.72, o.r], [-o.len * 0.25, o.r * 0.85], [0, o.r * 0.55]], { c, mat: D, capA: D, capB: D, seg: 10 });
    b.lathe([[-o.len - 0.04, o.r * 0.9], [-o.len + 0.06, o.r * 0.9]], { c, mat: S, seg: 10 });
    b.glow([c[0], c[1], c[2] - o.len - 0.05], o.r * 2.6);
  }
  return b.finish();
}

function cockpit(c: Vec3, r: Vec3): MeshData {
  const b = new MB();
  // Berço escuro e vidro baixo, alongado no eixo longitudinal.
  b.ellipsoid([c[0], c[1] - r[1] * 0.08, c[2]], [r[0] * 1.34, r[1] * 1.18, r[2] * 1.12], D);
  b.ellipsoid([c[0], c[1] + r[1] * 0.08, c[2] + r[2] * 0.015], [r[0], r[1] * 0.92, r[2]], GL);
  for (const side of [-1, 1]) {
    b.box([c[0] + side * r[0] * 1.08, c[1] + r[1] * 0.58, c[2] - r[2] * 0.12], [0.055, 0.075, r[2] * 0.94], S);
    b.box([c[0] + side * r[0] * 1.12, c[1] + r[1] * 0.12, c[2] + r[2] * 0.54], [0.025, 0.025, r[2] * 0.24], G);
  }
  // Moldura traseira e ponte frontal.
  b.box([c[0], c[1] + r[1] * 0.82, c[2] - r[2] * 0.73], [r[0] * 1.25, 0.07, r[2] * 0.18], P);
  b.box([c[0], c[1] + r[1] * 0.64, c[2] + r[2] * 0.86], [r[0] * 0.82, 0.055, 0.09], S);
  return b.finish();
}

function reactor(o: { r: number; ring: boolean; y: number; z: number }): MeshData {
  const b = new MB();
  b.ellipsoid([0, o.y, o.z], [o.r * 1.05, o.r * 0.72, o.r * 1.45], D);
  b.ellipsoid([0, o.y + o.r * 0.28, o.z], [o.r * 0.58, o.r * 0.58, o.r * 0.58], G).glow([0, o.y + o.r * 0.28, o.z], o.r * 2.3);
  if (o.ring) b.torus([0, o.y, o.z], o.r * 1.25, 0.035, S);
  return b.finish();
}

const stabilizer = (): MeshData => {
  const b = new MB();
  fin(b, 0.48, -2.1, -3.45, 0.12, 0.62, 0.52, P);
  b.glow([0.48, 0.76, -2.9], 0.15);
  return withMirror(b.finish());
};
const shield = (): MeshData => new MB().ellipsoid([0, 0.38, -1.75], [0.34, 0.18, 0.52], D).ellipsoid([0, 0.48, -1.75], [0.19, 0.10, 0.34], G).glow([0, 0.52, -1.75], 0.42).finish();
const capacitor = (): MeshData => {
  const b = new MB();
  b.lathe([[-0.78, 0.11], [-0.62, 0.14], [0.62, 0.14], [0.78, 0.11]], { c: [0.48, 0.4, -1.55], mat: D, capA: G, capB: G, seg: 10 });
  b.lathe([[-0.04, 0.155], [0.04, 0.155]], { c: [0.48, 0.4, -1.55], mat: S, seg: 10 }).glow([0.48, 0.4, -2.35], 0.22);
  return withMirror(b.finish());
};

const WINGS: Record<string, WingShape> = {
  // Delta agressiva e larga, com bordo de ataque muito varrido para trás.
  delta: { span: 4.05, rootChord: 4.65, tipChord: 0.42, sweep: 3.45, z: -0.22, thickness: 0.30, dihedral: 0.28 },
  // Asa manta: mais área e ponta menos afilada.
  wide: { span: 4.45, rootChord: 3.8, tipChord: 1.05, sweep: 1.45, z: -0.05, thickness: 0.32, dihedral: 0.18 },
  // Lâminas longas, estreitas e muito varridas.
  blade: { span: 4.35, rootChord: 3.25, tipChord: 0.22, sweep: 4.25, z: -0.38, thickness: 0.24, dihedral: 0.10 }
};

const BUILDERS: Record<string, () => MeshData> = {
  'fuselage/standard': () => hull({ length: 9.2, width: 0.78, height: 0.48, nose: 0.16, light: false }),
  'fuselage/light': () => hull({ length: 9.7, width: 0.69, height: 0.40, nose: 0.12, light: true }),
  'wings/delta': () => wings(WINGS.delta),
  'wings/wide': () => wings(WINGS.wide),
  'wings/blade': () => wings(WINGS.blade),
  'engines/ion': () => engine({ count: 1, radius: 0.57, length: 2.05, gap: 0, z: -3.35, y: -0.03 }),
  'engines/eco': () => engine({ count: 2, radius: 0.37, length: 1.85, gap: 0.92, z: -3.3, y: -0.04 }),
  'engines/plasma': () => engine({ count: 1, radius: 0.72, length: 2.35, gap: 0, z: -3.25, y: -0.03 }),
  'thrusters/maneuver': () => thrusters({ x: 1.02, y: -0.10, z: -1.42, len: 1.05, r: 0.14 }),
  'thrusters/boost': () => thrusters({ x: 1.62, y: -0.18, z: -1.78, len: 1.9, r: 0.20 }),
  'cockpit/standard': () => cockpit([0, 0.52, 1.42], [0.36, 0.25, 1.15]),
  'cockpit/aero': () => cockpit([0, 0.49, 1.55], [0.32, 0.22, 1.30]),
  'reactor/compact': () => reactor({ r: 0.28, ring: false, y: 0.34, z: -1.2 }),
  'reactor/surge': () => reactor({ r: 0.37, ring: true, y: 0.34, z: -1.2 }),
  'equipment/stabilizer': stabilizer,
  'equipment/shield': shield,
  'equipment/capacitor': capacitor
};

const SOCKETS: Record<string, { t: Vec3; s: Vec3 }> = {
  equipment2: { t: [0, -0.02, 0.2], s: [1, -1, 1] }
};
const cache = new Map<string, MeshData>();
export function partMesh(modelId: string): MeshData {
  let m = cache.get(modelId);
  if (!m) { const build = BUILDERS[modelId]; if (!build) throw new Error(`modelo desconhecido: ${modelId}`); m = build(); cache.set(modelId, m); }
  return m;
}
export const hasModel = (modelId: string): boolean => modelId in BUILDERS;
export interface Fitted { slotId: string; defId: string }
export function assembleShip(parts: readonly Fitted[]): MeshData {
  const meshes: MeshData[] = [];
  for (const { slotId, defId } of parts) {
    const def = getPart(defId); if (!def) continue;
    const m = partMesh(def.modelId), socket = SOCKETS[slotId];
    meshes.push(socket ? transform(m, socket.t, socket.s) : m);
  }
  return merge(...meshes);
}
export const partOnly = (defId: string): MeshData => partMesh(getPart(defId)!.modelId);
