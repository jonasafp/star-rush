import { getPart } from '../data/catalog';
import type { Vec3 } from './math';
import { MAT, MB, merge, transform, withMirror, type MeshData } from './mesh';

const { primary: P, secondary: S, dark: D, glow: G, glass: GL } = MAT;

type P2 = { x: number; z: number; y?: number };
type Section = { z: number; w: number; top: number; bottom: number; shoulder: number };

const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));

/** Adiciona triângulos com face voltada para a direção indicada. Cada face tem vértices próprios para preservar as quinas facetadas. */
function face(b: MB, a: Vec3, c: Vec3, d: Vec3, outward: Vec3, mat: number): void {
  const cross = (u: Vec3, v: Vec3): Vec3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const sub = (u: Vec3, v: Vec3): Vec3 => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const dot = (u: Vec3, v: Vec3): number => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const tri = (p: Vec3, q: Vec3, r: Vec3): void => {
    const v = dot(cross(sub(q, p), sub(r, p)), outward);
    const i = b.vert(p[0], p[1], p[2], mat);
    const j = b.vert(q[0], q[1], q[2], mat);
    const k = b.vert(r[0], r[1], r[2], mat);
    if (v >= 0) b.idx.push(i, j, k);
    else b.idx.push(i, k, j);
  };
  tri(a, c, d);
  // O quarto ponto é fornecido pelo chamador através do segundo triângulo em facesQuad.
}

function quad(b: MB, a: Vec3, c: Vec3, d: Vec3, e: Vec3, outward: Vec3, mat: number): void {
  const sub = (u: Vec3, v: Vec3): Vec3 => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const cr = (u: Vec3, v: Vec3): Vec3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const dot = (u: Vec3, v: Vec3): number => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const tri = (p: Vec3, q: Vec3, r: Vec3): void => {
    const i = b.vert(p[0], p[1], p[2], mat), j = b.vert(q[0], q[1], q[2], mat), k = b.vert(r[0], r[1], r[2], mat);
    if (dot(cr(sub(q, p), sub(r, p)), outward) >= 0) b.idx.push(i, j, k);
    else b.idx.push(i, k, j);
  };
  tri(a, c, d);
  tri(a, d, e);
}

function patch(b: MB, points: readonly P2[], y: number, mat: number, normal: Vec3 = [0, 1, 0]): void {
  if (points.length < 3) return;
  const center: Vec3 = [points.reduce((s, p) => s + p.x, 0) / points.length, y, points.reduce((s, p) => s + p.z, 0) / points.length];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length];
    face(b, center, [p.x, y + (p.y ?? 0), p.z], [q.x, y + (q.y ?? 0), q.z], normal, mat);
  }
}

/** Fuselagem facetada por anéis octogonais: nariz afilado, ombros largos e traseira volumosa. +Z é a dianteira. */
function hull(o: { scale: number }): MeshData {
  const b = new MB();
  const k = o.scale;
  const sections: Section[] = [
    { z: -4.75, w: 0.48, top: 0.28, bottom: -0.34, shoulder: 0.02 },
    { z: -3.95, w: 0.88, top: 0.52, bottom: -0.48, shoulder: 0.16 },
    { z: -2.75, w: 1.08, top: 0.64, bottom: -0.56, shoulder: 0.22 },
    { z: -1.35, w: 0.96, top: 0.65, bottom: -0.54, shoulder: 0.2 },
    { z: 0.15, w: 0.72, top: 0.62, bottom: -0.46, shoulder: 0.17 },
    { z: 1.65, w: 0.52, top: 0.55, bottom: -0.36, shoulder: 0.13 },
    { z: 3.15, w: 0.32, top: 0.39, bottom: -0.25, shoulder: 0.08 },
    { z: 4.55, w: 0.035, top: 0.13, bottom: -0.08, shoulder: 0.025 }
  ].map(s => ({ ...s, z: s.z * k, w: s.w * k, top: s.top * k, bottom: s.bottom * k, shoulder: s.shoulder * k }));

  const ring = (s: Section): Vec3[] => [
    [0, s.top, s.z], [s.w * 0.38, s.top * 0.94 + s.shoulder * 0.06, s.z],
    [s.w * 0.72, s.top * 0.72 + s.shoulder * 0.28, s.z], [s.w, s.shoulder, s.z],
    [s.w * 0.86, s.bottom * 0.35, s.z], [s.w * 0.5, s.bottom * 0.88, s.z], [0, s.bottom, s.z],
    [-s.w * 0.5, s.bottom * 0.88, s.z], [-s.w * 0.86, s.bottom * 0.35, s.z], [-s.w, s.shoulder, s.z],
    [-s.w * 0.72, s.top * 0.72 + s.shoulder * 0.28, s.z], [-s.w * 0.38, s.top * 0.94 + s.shoulder * 0.06, s.z]
  ];
  const rings = sections.map(ring);
  for (let r = 0; r < rings.length - 1; r++) {
    for (let j = 0; j < rings[r].length; j++) {
      const a = rings[r][j], d = rings[r][(j + 1) % rings[r].length];
      const c = rings[r + 1][j], e = rings[r + 1][(j + 1) % rings[r].length];
      const mx = (a[0] + d[0] + c[0] + e[0]) / 4, my = (a[1] + d[1] + c[1] + e[1]) / 4;
      const material = j === 0 || j === 9 ? S : (j === 2 || j === 7 ? D : P);
      quad(b, a, d, e, c, [mx, my, 0], material);
    }
  }
  // Fechamentos dianteiro e traseiro.
  const cap = (points: Vec3[], atFront: boolean, mat: number): void => {
    const center: Vec3 = [0, 0, points[0][2]];
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      face(b, center, p, q, [0, 0, atFront ? 1 : -1], mat);
    }
  };
  cap(rings[0], false, D);
  cap(rings[rings.length - 1], true, P);

  // Placas superiores facetadas: painéis separados, mas assentados sobre o casco.
  patch(b, [{ x: -0.48 * k, z: 3.5 * k }, { x: 0.48 * k, z: 3.5 * k }, { x: 0.28 * k, z: 1.7 * k }, { x: -0.28 * k, z: 1.7 * k }], 0.54 * k, S);
  patch(b, [{ x: -0.82 * k, z: -1.0 * k }, { x: -0.36 * k, z: -2.8 * k }, { x: 0.36 * k, z: -2.8 * k }, { x: 0.82 * k, z: -1.0 * k }], 0.60 * k, P);

  // Quilha inferior e duas carenagens de ombro que unem casco e asas.
  b.box([0, -0.48 * k, -1.65 * k], [0.54 * k, 0.16 * k, 2.25 * k], D);
  for (const side of [-1, 1]) {
    b.box([side * 0.82 * k, -0.02 * k, -1.15 * k], [0.25 * k, 0.31 * k, 1.75 * k], S);
    b.box([side * 0.72 * k, 0.42 * k, 0.35 * k], [0.12 * k, 0.045 * k, 1.0 * k], G);
    b.glow([side * 0.72 * k, 0.44 * k, 0.25 * k], 0.22 * k);
    for (const z of [-2.45, -1.8, -1.15]) {
      b.box([side * 0.94 * k, 0.2 * k, z * k], [0.075 * k, 0.035 * k, 0.16 * k], D);
    }
  }
  return b.finish();
}

interface WingO { span: number; sweep: number; chord: number; thickness: number; dihedral: number; style: 'delta' | 'wide' | 'blade' }

/** Asa como uma única superfície facetada extrudada, com bordos angulares e placas de cor. */
function wingHalf(o: WingO): MeshData {
  const b = new MB();
  const s = o.span, sw = o.sweep, ch = o.chord;
  const outline: P2[] = [
    { x: 0.58, z: 1.95 },
    { x: 1.25, z: 1.72 },
    { x: s, z: 1.95 - sw },
    { x: s * 0.94, z: 1.95 - sw - ch * 0.28 },
    { x: s * 0.77, z: 1.95 - sw - ch * 0.62 },
    { x: s * 0.49, z: 1.95 - ch * 0.82 },
    { x: 0.72, z: 1.95 - ch }
  ];
  if (o.style === 'blade') {
    outline[2] = { x: s, z: 1.95 - sw - 0.35 };
    outline[3] = { x: s * 0.92, z: 1.95 - sw - 0.55 };
    outline[4] = { x: s * 0.68, z: 1.95 - sw - 0.9 };
  }
  const centerX = outline.reduce((v, p) => v + p.x, 0) / outline.length;
  const centerZ = outline.reduce((v, p) => v + p.z, 0) / outline.length;
  const top = (p: P2): Vec3 => {
    const u = clamp(p.x / s, 0, 1);
    return [p.x, 0.04 + o.dihedral * u * u + o.thickness * (1 - 0.35 * u) / 2, p.z];
  };
  const bottom = (p: P2): Vec3 => {
    const u = clamp(p.x / s, 0, 1);
    return [p.x, 0.04 + o.dihedral * u * u - o.thickness * (1 - 0.35 * u) / 2, p.z];
  };
  const tc = top({ x: centerX, z: centerZ }), bc = bottom({ x: centerX, z: centerZ });
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i], q = outline[(i + 1) % outline.length];
    face(b, tc, top(p), top(q), [0, 1, 0], P);
    face(b, bc, bottom(q), bottom(p), [0, -1, 0], D);
    const a = top(p), d = top(q), e = bottom(q), c = bottom(p);
    const mx = (p.x + q.x) / 2 - centerX, mz = (p.z + q.z) / 2 - centerZ;
    quad(b, a, d, e, c, [mx, 0, mz], S);
  }
  // Grande painel azul no intradorso superior da asa; forma poligonal simples e barata.
  patch(b, [
    { x: 1.55, z: 1.35 }, { x: s * 0.84, z: 1.65 - sw },
    { x: s * 0.73, z: 1.15 - sw - ch * 0.22 }, { x: 2.0, z: 0.25 }
  ], 0.04 + o.dihedral * 0.22 + o.thickness * 0.52, S);
  // Pequenas nervuras de blindagem: criam leitura de painéis sem texturas.
  for (const x of [1.35, 1.78, 2.21, 2.64, 3.07, 3.5]) {
    const u = x / s;
    const z = 1.18 - sw * u - ch * 0.12;
    const y = 0.04 + o.dihedral * u * u + o.thickness * (1 - 0.35 * u) / 2 + 0.018;
    b.box([x, y, z], [0.085, 0.018, 0.22], S);
  }
  // Filete luminoso na ponta da asa.
  const tip = outline[2];
  b.box([tip.x - 0.10, 0.09 + o.dihedral, tip.z - 0.12], [0.055, 0.025, 0.25], G);
  b.glow([tip.x - 0.10, 0.12 + o.dihedral, tip.z - 0.12], 0.22);
  // Aleta vertical curta, inclinada para trás.
  const finBase: [Vec3, Vec3, Vec3, Vec3] = [
    [s * 0.84, 0.12 + o.dihedral, 0.1 - sw], [s * 0.98, 0.12 + o.dihedral, -0.15 - sw],
    [s * 0.92, 0.92 + o.dihedral, -0.55 - sw], [s * 0.82, 0.92 + o.dihedral, -0.15 - sw]
  ];
  b.slab(finBase.map(p => [[p[0] - 0.055, p[1], p[2]], [p[0] + 0.055, p[1], p[2]]] as [Vec3, Vec3]), P);
  return b.finish();
}
function wings(o: WingO): MeshData { return withMirror(wingHalf(o)); }

/** Carenagem traseira octogonal e bocal luminoso embutido. */
function engine(o: { count: number; radius: number; length: number; gap: number; z: number }): MeshData {
  const b = new MB();
  for (let i = 0; i < o.count; i++) {
    const x = (i - (o.count - 1) / 2) * o.gap;
    const r = o.radius;
    // A carenagem avança até dentro do casco, evitando aparência de motor pendurado.
    b.lathe([[-o.length, r * 0.88], [-o.length * 0.78, r * 1.18], [-o.length * 0.35, r * 1.08], [0.15, r * 0.72]], {
      c: [x, -0.02, o.z], s: [1.0, 0.82], n: 1.65, mat: D, capA: D, seg: 12
    });
    b.lathe([[-o.length - 0.035, r * 0.94], [-o.length + 0.08, r * 1.08]], {
      c: [x, -0.02, o.z], s: [1.0, 0.82], n: 1.7, mat: S, seg: 12
    });
    b.lathe([[-o.length - 0.07, r * 0.64], [-o.length - 0.045, r * 0.64]], {
      c: [x, -0.02, o.z], mat: G, seg: 16
    });
    b.glow([x, -0.02, o.z - o.length - 0.08], r * 2.0);
    // Aletas de refrigeração laterais do bocal.
    for (const side of [-1, 1]) b.box([x + side * r * 0.95, -0.02, o.z - o.length * 0.52], [0.045, r * 0.48, o.length * 0.24], S);
  }
  return b.finish();
}

function thrusters(o: { x: number; y: number; z: number; len: number; r: number }): MeshData {
  const b = new MB();
  for (const side of [-1, 1]) {
    const x = side * o.x;
    b.lathe([[-o.len, o.r * 0.72], [-o.len * 0.65, o.r], [0, o.r * 0.58]], { c: [x, o.y, o.z], s: [1, 0.8], n: 1.6, mat: D, capA: G, seg: 10 });
    b.lathe([[-o.len - 0.025, o.r * 0.78], [-o.len + 0.08, o.r * 0.9]], { c: [x, o.y, o.z], mat: S, seg: 12 });
    b.glow([x, o.y, o.z - o.len - 0.05], o.r * 2.5);
  }
  return b.finish();
}

/** Canopy facetado e baixo, com moldura lateral integrada. */
function cockpit(c: Vec3, r: Vec3): MeshData {
  const b = new MB();
  const sections: Section[] = [
    { z: -1, w: 0.08, top: 0.12, bottom: -0.04, shoulder: 0.02 },
    { z: -0.62, w: 0.62, top: 0.38, bottom: -0.08, shoulder: 0.12 },
    { z: 0.0, w: 0.9, top: 0.48, bottom: -0.12, shoulder: 0.15 },
    { z: 0.72, w: 0.76, top: 0.42, bottom: -0.1, shoulder: 0.13 },
    { z: 1.35, w: 0.42, top: 0.28, bottom: -0.07, shoulder: 0.08 },
    { z: 1.7, w: 0.04, top: 0.08, bottom: -0.02, shoulder: 0.01 }
  ];
  const rings = sections.map(s => {
    const z = c[2] + s.z * r[2] / 1.7;
    const w = s.w * r[0] / 0.9;
    const yTop = c[1] + s.top * r[1] / 0.48;
    const yBottom = c[1] + s.bottom * r[1] / 0.48;
    const sh = s.shoulder * r[1] / 0.48;
    return [
      [c[0], yTop, z], [c[0] + w * 0.62, yTop * 0.88 + sh * 0.12, z], [c[0] + w, c[1] + sh, z],
      [c[0] + w * 0.7, yBottom, z], [c[0], yBottom, z], [c[0] - w * 0.7, yBottom, z],
      [c[0] - w, c[1] + sh, z], [c[0] - w * 0.62, yTop * 0.88 + sh * 0.12, z]
    ] as Vec3[];
  });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 8; j++) {
    const a = rings[i][j], d = rings[i][(j + 1) % 8], cc = rings[i + 1][j], e = rings[i + 1][(j + 1) % 8];
    const mx = (a[0] + d[0] + cc[0] + e[0]) / 4 - c[0];
    const my = (a[1] + d[1] + cc[1] + e[1]) / 4 - c[1];
    quad(b, a, d, e, cc, [mx, my, 0], GL);
  }
  // Molduras finas paralelas ao vidro.
  for (const side of [-1, 1]) {
    b.box([c[0] + side * r[0] * 0.98, c[1] - r[1] * 0.02, c[2] + r[2] * 0.03], [0.055, 0.07, r[2] * 0.58], S);
  }
  return b.finish();
}

function reactor(o: { r: number; ring: boolean; y: number; z: number }): MeshData {
  const b = new MB();
  b.ellipsoid([0, o.y, o.z], [o.r * 1.25, o.r * 0.72, o.r * 1.65], D);
  b.ellipsoid([0, o.y + o.r * 0.42, o.z], [o.r * 0.62, o.r * 0.38, o.r * 0.72], G);
  b.glow([0, o.y + o.r * 0.42, o.z], o.r * 2.4);
  if (o.ring) b.torus([0, o.y, o.z], o.r * 1.28, 0.045, S);
  return b.finish();
}

const stabilizer = (): MeshData => {
  const b = new MB();
  b.box([0, 0.34, -1.75], [0.48, 0.14, 0.72], D);
  b.ellipsoid([0, 0.48, -1.75], [0.28, 0.19, 0.42], G).glow([0, 0.55, -1.75], 0.42);
  return b.finish();
};
const shield = (): MeshData => new MB().ellipsoid([0, 0.35, -1.8], [0.42, 0.22, 0.58], D).ellipsoid([0, 0.49, -1.8], [0.23, 0.12, 0.38], G).glow([0, 0.55, -1.8], 0.48).finish();
const capacitor = (): MeshData => {
  const b = new MB();
  b.lathe([[-0.9, 0.12], [-0.7, 0.16], [0.7, 0.16], [0.9, 0.12]], { c: [0.52, 0.34, -1.6], mat: D, capA: G, capB: G });
  b.lathe([[-0.05, 0.18], [0.05, 0.18]], { c: [0.52, 0.34, -1.6], mat: S }).glow([0.52, 0.34, -2.5], 0.25);
  return withMirror(b.finish());
};

const WINGS: Record<string, WingO> = {
  delta: { span: 4.55, sweep: 2.55, chord: 4.25, thickness: 0.42, dihedral: 0.32, style: 'delta' },
  wide: { span: 4.85, sweep: 1.55, chord: 3.55, thickness: 0.48, dihedral: 0.22, style: 'wide' },
  blade: { span: 4.75, sweep: 3.45, chord: 3.55, thickness: 0.32, dihedral: 0.16, style: 'blade' }
};


/** NOVA-7: interceptor de asa-canard integrada, inspirado na referência de vista superior. */
function nova7(): MeshData {
  const b = new MB();

  // Casco monocoque central: nariz comprido, dorso facetado e cauda estreita.
  b.lathe([
    [-5.05, 0.10], [-4.72, 0.34], [-4.05, 0.53], [-3.15, 0.61],
    [-2.15, 0.58], [-0.75, 0.48], [0.75, 0.40], [2.05, 0.34],
    [3.25, 0.27], [4.45, 0.17], [5.35, 0.015]
  ], { c: [0, 0.02, 0], s: [1.0, 0.72], n: 1.35, mat: P, seg: 16 });

  // Quilha inferior, espinha dorsal e placas longitudinais de blindagem.
  b.box([0, -0.39, -2.35], [0.34, 0.16, 2.45], D);
  b.box([0, 0.43, -1.15], [0.31, 0.075, 2.55], S);
  b.box([0, 0.38, 2.65], [0.19, 0.045, 1.95], P);
  b.box([0, 0.31, -3.72], [0.43, 0.11, 0.92], D);

  // A asa é construída como um conjunto de placas facetadas sobrepostas.
  // Cada placa tem espessura real e termina em bordos recortados, sem aleta de avião.
  const wing = (side: number): void => {
    const plate = (points: [number, number, number, number][], mat: number): void => {
      b.slab(points.map(([x, y, z, thick]) => [
        [side * x, y - thick, z], [side * x, y + thick, z]
      ] as [Vec3, Vec3]), mat);
    };

    // Ombro largo que nasce por baixo da fuselagem e forma a raiz da asa.
    plate([
      [0.42, 0.12, 2.45, 0.16], [2.12, 0.10, 2.22, 0.16],
      [2.85, 0.06, -0.15, 0.13], [1.08, 0.08, -1.75, 0.14]
    ], P);

    // Grande carenagem externa: bordo dianteiro oblíquo e ponta longa e afilada.
    plate([
      [1.62, 0.08, 2.18, 0.15], [5.28, 0.04, 1.72, 0.13],
      [4.72, 0.015, -0.15, 0.11], [3.42, 0.025, -3.95, 0.10]
    ], P);

    // Lâmina interna recortada, criando o vazio característico entre asa e casco.
    plate([
      [1.12, 0.045, -1.18, 0.12], [2.88, 0.035, -0.10, 0.11],
      [3.38, 0.02, -2.45, 0.095], [2.12, 0.025, -4.72, 0.075]
    ], S);

    // Painel azul-marinho profundo, embutido na face superior da asa.
    plate([
      [1.88, 0.235, 1.50, 0.018], [4.62, 0.17, 1.18, 0.018],
      [4.12, 0.135, -0.18, 0.018], [2.95, 0.14, -2.85, 0.018]
    ], D);

    // Placa de transição clara, com recorte diagonal junto à raiz.
    plate([
      [0.92, 0.255, 1.38, 0.018], [2.12, 0.235, 1.18, 0.018],
      [2.66, 0.20, -0.25, 0.018], [1.55, 0.19, -1.22, 0.018]
    ], S);

    // Reforços de borda, pequenas placas técnicas e conduítes ciano.
    b.box([side * 3.30, 0.19, -0.72], [1.18, 0.025, 0.045], G);
    b.box([side * 2.10, 0.21, 1.53], [0.42, 0.025, 0.055], D);
    b.box([side * 4.76, 0.105, 1.23], [0.20, 0.025, 0.055], D);
    for (const z of [0.78, 0.25, -0.28, -0.81]) {
      b.box([side * (2.72 + (0.78 - z) * 0.18), 0.205, z], [0.22, 0.018, 0.035], S);
    }
    b.box([side * 4.48, 0.12, -0.62], [0.055, 0.025, 0.22], G);
    b.glow([side * 4.86, 0.13, 1.48], 0.20);
    b.glow([side * 3.25, 0.18, -0.72], 0.14);

    // Pequeno sensor preto na raiz da asa, com lente luminosa.
    b.box([side * 1.55, 0.31, 2.12], [0.38, 0.13, 0.34], D);
    b.ellipsoid([side * 1.55, 0.43, 2.12], [0.16, 0.055, 0.19], GL);
    b.glow([side * 1.55, 0.46, 2.12], 0.16);
  };
  wing(1);
  wing(-1);

  // Cockpit estreito, profundo e centralizado na espinha dorsal.
  const canopy = cockpit([0, 0.47, 2.62], [0.31, 0.34, 1.58]);
  // Dois propulsores alojados dentro da raiz traseira das asas.
  const engines = engine({ count: 2, radius: 0.39, length: 1.72, gap: 2.12, z: -3.62 });

  // Reator central e dissipadores embutidos na carenagem traseira.
  const core = reactor({ r: 0.20, ring: true, y: 0.43, z: -2.75 });
  for (const side of [-1, 1]) {
    b.box([side * 0.78, -0.015, -3.38], [0.18, 0.12, 0.88], D);
    b.box([side * 0.79, 0.12, -3.30], [0.075, 0.025, 0.58], G);
    b.glow([side * 0.79, 0.15, -3.28], 0.13);
  }

  return merge(b.finish(), canopy, engines, core);
}

const BUILDERS: Record<string, () => MeshData> = {
  'ship/nova': nova7,
  'fuselage/standard': () => hull({ scale: 1 }),
  'fuselage/light': () => hull({ scale: 0.94 }),
  'wings/delta': () => wings(WINGS.delta),
  'wings/wide': () => wings(WINGS.wide),
  'wings/blade': () => wings(WINGS.blade),
  'engines/ion': () => engine({ count: 1, radius: 0.62, length: 2.05, gap: 0, z: -3.55 }),
  'engines/eco': () => engine({ count: 2, radius: 0.38, length: 1.9, gap: 0.92, z: -3.55 }),
  'engines/plasma': () => engine({ count: 1, radius: 0.78, length: 2.35, gap: 0, z: -3.5 }),
  'thrusters/maneuver': () => thrusters({ x: 1.22, y: -0.16, z: -1.55, len: 1.05, r: 0.16 }),
  'thrusters/boost': () => thrusters({ x: 1.72, y: -0.22, z: -1.85, len: 1.75, r: 0.22 }),
  'cockpit/standard': () => cockpit([0, 0.48, 1.2], [0.42, 0.56, 1.38]),
  'cockpit/aero': () => cockpit([0, 0.5, 1.35], [0.38, 0.48, 1.45]),
  'reactor/compact': () => reactor({ r: 0.28, ring: false, y: 0.34, z: -1.35 }),
  'reactor/surge': () => reactor({ r: 0.38, ring: true, y: 0.34, z: -1.35 }),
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
export function assembleShip(parts: readonly Fitted[], shipModelId?: string): MeshData {
  if (shipModelId === 'ship/nova') return partMesh('ship/nova');
  const meshes: MeshData[] = [];
  for (const { slotId, defId } of parts) {
    const def = getPart(defId);
    if (!def) continue;
    const socket = SOCKETS[slotId];
    const mesh = partMesh(def.modelId);
    meshes.push(socket ? transform(mesh, socket.t, socket.s) : mesh);
  }
  return merge(...meshes);
}
export const partOnly = (defId: string): MeshData => partMesh(getPart(defId)!.modelId);
