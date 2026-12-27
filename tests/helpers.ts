import { createNewGame, type GameState } from '../src/progression/state';

export function mulberry32(a: number): () => number {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const rich = (o: { credits?: number; level?: number } = {}): GameState => {
  const s = createNewGame();
  s.player.credits = o.credits ?? 1e6;
  s.player.level = o.level ?? 50;
  return s;
};
export function must<T>(r: { ok: true; value: T } | { ok: false; message: string }): T {
  if (!r.ok) throw new Error(r.message);
  return r.value;
}
