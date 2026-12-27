
import { getPart } from '../data/catalog';
import type { Vec3 } from './math';
import {
  MAT,
  MB,
  merge,
  transform,
  withMirror,
  type MeshData
} from './mesh';

const {
  primary: P,
  secondary: S,
  dark: D,
  glow: G,
  glass: GL
} = MAT;

// ============================================================
// UTILITÁRIOS
// ============================================================

const sm = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Cria uma placa facetada com espessura.
 * Os pontos definem o contorno da placa.
 */
function armorPlate(
  b: MB,
  points: [Vec3, Vec3, Vec3, Vec3],
  thickness: number,
  mat: number
): void {

  const section = (v: Vec3): [Vec3, Vec3] => [
    [v[0], v[1] - thickness / 2, v[2]],
    [v[0], v[1] + thickness / 2, v[2]]
  ];

  b.slab([
    section(points[0]),
    section(points[1]),
    section(points[2]),
    section(points[3])
  ], mat);
}

/** Aleta vertical. */
function fin(
  b: MB,
  x: number,
  zf: number,
  zb: number,
  y0: number,
  h: number,
  rake: number,
  m: number,
  th = 0.04
): void {

  const p = (z: number, y: number): [Vec3, Vec3] => [
    [x - th, y, z],
    [x + th, y, z]
  ];

  b.slab([
    p(zf, y0),
    p(zb, y0),
    p(zb - rake * 0.3, y0 + h),
    p(zf - rake, y0 + h)
  ], m);
}

// ============================================================
// FUSELAGEM PROCEDURAL
// ============================================================

function fuselage(o: {
  L: number;
  w: number;
  h: number;
  nose: number;
  zc: number;
  intakes: boolean;
}): MeshData {

  const b = new MB();
  const { L, w, h, nose, zc } = o;

  const R = (t: number): number =>
    (0.62 + 0.38 * sm(0, 0.35, t)) *
    (1 - 0.97 * sm(nose, 1, t) ** 1.25);

  // Estrutura central
  b.lathe(
    Array.from({ length: 25 }, (_, k) => {
      const t = k / 24;
      return [
        (t - 0.5) * L + zc,
        Math.max(0.025, R(t))
      ] as [number, number];
    }),
    {
      s: [w, h],
      n: 2.35,
      mat: P,
      capA: D,
      capB: P
    }
  );

  // Espinha dorsal
  b.box(
    [0, h * 0.82, zc - L * 0.12],
    [w * 0.55, h * 0.38, L * 0.48],
    S
  );

  // Blindagem superior frontal
  armorPlate(b, [
    [-w * 0.82, h * 0.62, zc + L * 0.37],
    [w * 0.82, h * 0.62, zc + L * 0.37],
    [w * 0.48, h * 0.82, zc + L * 0.12],
    [-w * 0.48, h * 0.82, zc + L * 0.12]
  ], 0.055, P);

  // Blindagem superior traseira
  armorPlate(b, [
    [-w * 0.95, h * 0.62, zc - L * 0.05],
    [w * 0.95, h * 0.62, zc - L * 0.05],
    [w * 0.78, h * 0.8, zc - L * 0.35],
    [-w * 0.78, h * 0.8, zc - L * 0.35]
  ], 0.07, S);

  // Quilha inferior
  b.box(
    [0, -h * 0.83, zc - L * 0.12],
    [w * 0.55, h * 0.3, L * 0.62],
    D
  );

  // Blindagem lateral
  for (const sx of [-1, 1]) {

    // Ombro estrutural
    b.box(
      [sx * w * 0.82, h * 0.18, zc - L * 0.02],
      [w * 0.48, h * 0.42, L * 0.5],
      S
    );

    // Placa lateral frontal
    armorPlate(b, [
      [sx * w * 0.68, h * 0.3, zc + L * 0.38],
      [sx * w * 1.08, h * 0.12, zc + L * 0.2],
      [sx * w * 1.12, -h * 0.12, zc - L * 0.12],
      [sx * w * 0.72, h * 0.05, zc - L * 0.02]
    ], 0.06, P);

    // Entradas de ar
    if (o.intakes) {

      b.box(
        [sx * w * 1.08, -h * 0.02, zc - L * 0.03],
        [0.055, h * 0.4, L * 0.18],
        D
      );

      b.box(
        [sx * w * 1.12, -h * 0.02, zc - L * 0.03],
        [0.025, h * 0.22, L * 0.11],
        G
      );
    }

    // Iluminação lateral
    b.box(
      [sx * w * 1.05, h * 0.31, zc + L * 0.13],
      [0.035, 0.025, L * 0.2],
      G
    );

    b.glow(
      [sx * w * 1.05, h * 0.31, zc + L * 0.13],
      0.16
    );
  }

  // Painel frontal
  armorPlate(b, [
    [-w * 0.48, h * 0.85, zc + L * 0.32],
    [w * 0.48, h * 0.85, zc + L * 0.32],
    [w * 0.12, h * 0.98, zc + L * 0.49],
    [-w * 0.12, h * 0.98, zc + L * 0.49]
  ], 0.035, S);

  return b.finish();
}

// ============================================================
// ASAS PROCEDURAIS
// ============================================================

interface WingO {
  xin: number;
  span: number;
  rc: number;
  tc: number;
  sweep: number;
  z0: number;
  y0: number;
  rise: number;
  th: number;
  tip: 'fin' | 'blade';
}

function wings(o: WingO): MeshData {

  const b = new MB();
  const N = 12;

  const LE = (u: number): number =>
    o.z0 + o.rc / 2 - o.sweep * u;

  const CH = (u: number): number =>
    o.rc * (1 - u) + o.tc * u;

  const Y = (u: number): number =>
    o.y0 + o.rise * u * u;

  const T = (u: number): number =>
    o.th * (1 - 0.78 * u) + 0.035;

  const point = (
    u: number,
    f: number,
    upper: boolean
  ): Vec3 => {

    const x = o.xin + o.span * u;
    const z = LE(u) - CH(u) * f;

    const y = Y(u) +
      (upper ? T(u) / 2 : -T(u) / 2);

    return [x, y, z];
  };

  // Corpo principal das asas
  for (let i = 0; i < N; i++) {

    const u0 = i / N;
    const u1 = (i + 1) / N;

    const section = (
      u: number,
      f: number
    ): [Vec3, Vec3] => [
      point(u, f, false),
      point(u, f, true)
    ];

    b.slab([
      section(u0, 0),
      section(u0, 1),
      section(u1, 1),
      section(u1, 0)
    ], P);

    // Painel do bordo de ataque
    const a = 0.13;

    armorPlate(b, [
      point(u0, 0, true),
      point(u0, a, true),
      point(u1, a, true),
      point(u1, 0, true)
    ], 0.025, S);

    // Painéis centrais
    if (i > 1 && i < N - 2) {

      armorPlate(b, [
        point(u0, 0.22, true),
        point(u0, 0.63, true),
        point(u1, 0.63, true),
        point(u1, 0.22, true)
      ], 0.025, i % 3 === 0 ? S : P);
    }
  }

  // Blindagem da raiz
  armorPlate(b, [
    point(0.04, 0.12, true),
    point(0.04, 0.84, true),
    point(0.42, 0.72, true),
    point(0.42, 0.22, true)
  ], 0.065, S);

  // Reforço inferior
  armorPlate(b, [
    point(0.08, 0.2, false),
    point(0.08, 0.8, false),
    point(0.65, 0.65, false),
    point(0.65, 0.28, false)
  ], 0.035, D);

  // Painel azul externo
  armorPlate(b, [
    point(0.56, 0.16, true),
    point(0.56, 0.42, true),
    point(0.91, 0.3, true),
    point(0.91, 0.12, true)
  ], 0.035, S);

  // Extremidade
  const xt = o.xin + o.span;
  const zf = LE(1);
  const zb = LE(1) - CH(1);
  const yb = Y(1);

  if (o.tip === 'fin') {

    fin(
      b,
      xt,
      zf,
      zb,
      yb,
      0.72,
      0.38,
      P,
      0.055
    );

    b.box(
      [xt, yb + 0.74, zf - 0.3],
      [0.055, 0.045, 0.16],
      G
    );

    b.glow(
      [xt, yb + 0.74, zf - 0.3],
      0.2
    );

  } else {

    armorPlate(b, [
      point(0.85, 0.05, true),
      point(0.85, 0.95, true),
      point(1, 0.95, true),
      point(1, 0.05, true)
    ], 0.04, S);

    b.box(
      [xt - 0.08, yb + 0.025, (zf + zb) / 2],
      [0.12, 0.05, Math.max(0.2, (zf - zb) / 2)],
      G
    );

    b.glow([xt, yb, zb], 0.25);
  }

  return withMirror(b.finish());
}

// ============================================================
// MOTORES
// ============================================================

function engine(o: {
  n: number;
  r: number;
  len: number;
  gap: number;
  z: number;
  fins?: boolean;
}): MeshData {

  const b = new MB();
  const { r, len: L } = o;

  for (let i = 0; i < o.n; i++) {

    const x = (i - (o.n - 1) / 2) * o.gap;
    const c: Vec3 = [x, 0, o.z];

    // Carcaça principal
    b.lathe([
      [-L, r],
      [-0.85 * L, 1.12 * r],
      [-0.55 * L, 1.16 * r],
      [-0.2 * L, 0.95 * r],
      [0, 0.75 * r]
    ], {
      c,
      mat: D,
      capA: D,
      capB: D,
      n: 2.5
    });

    // Blindagem traseira
    b.lathe([
      [-L * 0.92, 1.2 * r],
      [-L * 0.72, 1.24 * r],
      [-L * 0.55, 1.12 * r]
    ], {
      c,
      mat: S,
      seg: 12
    });

    // Anel de contenção
    b.lathe([
      [-L - 0.08, 1.12 * r],
      [-L + 0.08, 1.12 * r]
    ], {
      c,
      mat: P,
      seg: 16
    });

    // Núcleo energético
    b.lathe([
      [-L - 0.1, r * 0.72],
      [-L - 0.04, r * 0.68]
    ], {
      c,
      mat: G,
      seg: 16
    });

    b.glow(
      [x, 0, o.z - L - 0.12],
      r * 2.5
    );

    // Aletas estruturais
    if (o.fins) {

      for (const sy of [-1, 1]) {

        b.box(
          [x, sy * r * 1.15, o.z - L * 0.52],
          [r * 0.18, r * 0.55, L * 0.38],
          P
        );

        b.box(
          [x, sy * r * 1.15, o.z - L * 0.52],
          [r * 0.2, r * 0.12, L * 0.28],
          S
        );
      }
    }
  }

  return b.finish();
}

// ============================================================
// PROPULSORES AUXILIARES
// ============================================================

function thrusters(o: {
  x: number;
  y: number;
  z: number;
  len: number;
  r: number;
}): MeshData {

  const b = new MB();
  const { r, len: L } = o;
  const c: Vec3 = [o.x, o.y, o.z];

  b.lathe([
    [-L, r],
    [-0.7 * L, 0.95 * r],
    [-0.3 * L, 0.8 * r],
    [0, 0.55 * r]
  ], {
    c,
    mat: D,
    capA: G
  });

  b.lathe([
    [-L - 0.01, 1.1 * r],
    [-L + 0.25 * r * 2, 1.1 * r]
  ], {
    c,
    mat: S
  });

  b.glow(
    [o.x, o.y, o.z - L - 0.05],
    r * 3
  );

  return withMirror(b.finish());
}

// ============================================================
// COCKPIT
// ============================================================

function cockpit(c: Vec3, r: Vec3): MeshData {

  const b = new MB();

  // Moldura externa
  b.ellipsoid(
    c,
    [r[0] * 1.3, r[1] * 1.18, r[2] * 1.12],
    D
  );

  // Vidro escuro
  b.ellipsoid(
    [c[0], c[1] + r[1] * 0.12, c[2]],
    [r[0], r[1] * 0.88, r[2]],
    GL
  );

  for (const sx of [-1, 1]) {

    // Estrutura lateral
    b.box(
      [
        c[0] + sx * r[0] * 1.12,
        c[1],
        c[2] - r[2] * 0.1
      ],
      [0.065, 0.09, r[2] * 1.65],
      S
    );

    // Luz lateral
    b.box(
      [
        c[0] + sx * r[0] * 1.17,
        c[1] + r[1] * 0.2,
        c[2] - r[2] * 0.25
      ],
      [0.025, 0.025, r[2] * 0.55],
      G
    );
  }

  // Proteção traseira
  b.box(
    [c[0], c[1] + r[1] * 0.55, c[2] - r[2] * 0.78],
    [r[0] * 1.6, 0.1, r[2] * 0.25],
    P
  );

  // Indicador frontal
  b.box(
    [c[0], c[1] + r[1] * 0.25, c[2] + r[2] * 0.85],
    [r[0] * 0.45, 0.025, 0.045],
    G
  );

  return b.finish();
}

// ============================================================
// REATOR
// ============================================================

function reactor(o: {
  r: number;
  ring: boolean;
  y: number;
  z: number;
}): MeshData {

  const b = new MB();
  const { r } = o;

  b.ellipsoid(
    [0, o.y, o.z],
    [r * 1.1, r * 0.8, r * 1.6],
    D
  );

  b.ellipsoid(
    [0, o.y + r * 0.45, o.z],
    [r * 0.6, r * 0.6, r * 0.6],
    G
  );

  b.glow(
    [0, o.y + r * 0.45, o.z],
    r * 2.6
  );

  if (o.ring) {
    b.torus(
      [0, o.y, o.z],
      r * 1.35,
      0.04,
      S
    );
  }

  return b.finish();
}

// ============================================================
// EQUIPAMENTOS
// ============================================================

const stabilizer = (): MeshData => {

  const b = new MB();

  fin(
    b,
    0.45,
    -2.2,
    -3.6,
    0.18,
    0.8,
    0.7,
    P
  );

  b.glow([0.45, 0.98, -3.0], 0.18);

  return withMirror(b.finish());
};

const shield = (): MeshData => {

  return new MB()
    .ellipsoid(
      [0, 0.42, -1.9],
      [0.34, 0.2, 0.6],
      D
    )
    .ellipsoid(
      [0, 0.55, -1.9],
      [0.2, 0.1, 0.4],
      G
    )
    .glow(
      [0, 0.6, -1.9],
      0.5
    )
    .finish();
};

const capacitor = (): MeshData => {

  const b = new MB();

  b.lathe([
    [-0.9, 0.12],
    [-0.7, 0.14],
    [0.7, 0.14],
    [0.9, 0.12]
  ], {
    c: [0.5, 0.42, -1.6],
    mat: D,
    capA: G,
    capB: G
  });

  b.lathe([
    [-0.05, 0.16],
    [0.05, 0.16]
  ], {
    c: [0.5, 0.42, -1.6],
    mat: S
  });

  b.glow(
    [0.5, 0.42, -2.5],
    0.25
  );

  return withMirror(b.finish());
};

// ============================================================
// CONFIGURAÇÕES DAS ASAS
// ============================================================

const WINGS: Record<string, WingO> = {

  delta: {
    xin: 0.38,
    span: 4.15,
    rc: 4.8,
    tc: 0.55,
    sweep: 3.65,
    z0: -0.15,
    y0: -0.02,
    rise: 0.42,
    th: 0.3,
    tip: 'fin'
  },

  wide: {
    xin: 0.38,
    span: 4.7,
    rc: 3.8,
    tc: 1.15,
    sweep: 1.65,
    z0: 0,
    y0: -0.03,
    rise: 0.22,
    th: 0.27,
    tip: 'fin'
  },

  blade: {
    xin: 0.38,
    span: 4.5,
    rc: 3.5,
    tc: 0.3,
    sweep: 4.6,
    z0: -0.4,
    y0: -0.04,
    rise: 0.08,
    th: 0.23,
    tip: 'blade'
  }
};

// ============================================================
// CATÁLOGO DE MODELOS
// ============================================================

const BUILDERS: Record<string, () => MeshData> = {

  // FUSELAGENS

  'fuselage/standard': () =>
    fuselage({
      L: 9.2,
      w: 0.62,
      h: 0.4,
      nose: 0.62,
      zc: 0.1,
      intakes: true
    }),

  'fuselage/light': () =>
    fuselage({
      L: 9.8,
      w: 0.5,
      h: 0.34,
      nose: 0.55,
      zc: 0.2,
      intakes: false
    }),

  // ASAS

  'wings/delta': () => wings(WINGS.delta),
  'wings/wide': () => wings(WINGS.wide),
  'wings/blade': () => wings(WINGS.blade),

  // MOTORES

  'engines/ion': () =>
    engine({
      n: 1,
      r: 0.62,
      len: 2.3,
      gap: 0,
      z: -3.3
    }),

  'engines/eco': () =>
    engine({
      n: 2,
      r: 0.38,
      len: 2.0,
      gap: 1.0,
      z: -3.3
    }),

  'engines/plasma': () =>
    engine({
      n: 1,
      r: 0.8,
      len: 2.6,
      gap: 0,
      z: -3.2,
      fins: true
    }),

  // PROPULSORES

  'thrusters/maneuver': () =>
    thrusters({
      x: 0.95,
      y: -0.12,
      z: -1.4,
      len: 1.3,
      r: 0.15
    }),

  'thrusters/boost': () =>
    thrusters({
      x: 1.8,
      y: -0.3,
      z: -1.8,
      len: 2.4,
      r: 0.22
    }),

  // CABINES

  'cockpit/standard': () =>
    cockpit(
      [0, 0.48, 1.65],
      [0.31, 0.25, 1.35]
    ),

  'cockpit/aero': () =>
    cockpit(
      [0, 0.43, 1.7],
      [0.28, 0.21, 1.55]
    ),

  // REATORES

  'reactor/compact': () =>
    reactor({
      r: 0.28,
      ring: false,
      y: 0.36,
      z: -1.2
    }),

  'reactor/surge': () =>
    reactor({
      r: 0.38,
      ring: true,
      y: 0.36,
      z: -1.2
    }),

  // EQUIPAMENTOS

  'equipment/stabilizer': stabilizer,
  'equipment/shield': shield,
  'equipment/capacitor': capacitor
};

// ============================================================
// ENCAIXES
// ============================================================

const SOCKETS: Record<string, {
  t: Vec3;
  s: Vec3;
}> = {

  equipment2: {
    t: [0, -0.02, 0.2],
    s: [1, -1, 1]
  }
};

// ============================================================
// CACHE DE GEOMETRIA
// ============================================================

const cache = new Map<string, MeshData>();

export function partMesh(modelId: string): MeshData {

  let m = cache.get(modelId);

  if (!m) {

    const build = BUILDERS[modelId];

    if (!build) {
      throw new Error(`modelo desconhecido: ${modelId}`);
    }

    m = build();
    cache.set(modelId, m);
  }

  return m;
}

export const hasModel = (modelId: string): boolean =>
  modelId in BUILDERS;

// ============================================================
// MONTAGEM DA NAVE
// ============================================================

export interface Fitted {
  slotId: string;
  defId: string;
}

/**
 * Monta uma nave utilizando peças independentes.
 * Todas as peças são combinadas em uma única MeshData.
 */
export function assembleShip(
  parts: readonly Fitted[]
): MeshData {

  const ms: MeshData[] = [];

  for (const { slotId, defId } of parts) {

    const def = getPart(defId);

    if (!def) continue;

    const sock = SOCKETS[slotId];
    const m = partMesh(def.modelId);

    ms.push(
      sock
        ? transform(m, sock.t, sock.s)
        : m
    );
  }

  return merge(...ms);
}

/**
 * Retorna somente uma peça.
 * Utilizado pelo sistema de visualização de componentes.
 */
export const partOnly = (defId: string): MeshData =>
  partMesh(getPart(defId)!.modelId);
