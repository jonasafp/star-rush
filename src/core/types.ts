export const STATS = ['topSpeed', 'acceleration', 'handling', 'turbo', 'durability', 'energy', 'stability', 'efficiency'] as const;
export type StatKey = (typeof STATS)[number];
export type StatBlock = Record<StatKey, number>;
/** Pesos de -1 a 1: fração do orçamento da peça que vira (ou custa) cada atributo. */
export type StatProfile = Partial<Record<StatKey, number>>;

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

export const CATEGORIES = ['fuselage', 'wings', 'engines', 'thrusters', 'cockpit', 'equipment', 'reactor'] as const;
export type Category = (typeof CATEGORIES)[number];

export type ShipClass = 'balanced' | 'speed' | 'endurance';

export type ErrorCode =
  | 'NOT_FOUND' | 'LOCKED' | 'WRONG_CATEGORY' | 'INCOMPATIBLE' | 'IN_USE'
  | 'NOT_ENOUGH_CREDITS' | 'MAX_LEVEL' | 'ALREADY_OWNED' | 'NOT_OWNED';

export type Result<T> = { ok: true; value: T } | { ok: false; error: ErrorCode; message: string };
export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (error: ErrorCode, message: string): { ok: false; error: ErrorCode; message: string } => ({ ok: false, error, message });

export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const emptyStats = (): StatBlock => ({ topSpeed: 0, acceleration: 0, handling: 0, turbo: 0, durability: 0, energy: 0, stability: 0, efficiency: 0 });
