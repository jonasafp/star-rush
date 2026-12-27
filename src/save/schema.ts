import { clamp } from '../core/types';
import { BALANCE, partMaxLevel } from '../data/balance';
import { allShips, getPart, getShip } from '../data/catalog';
import { SAVE_VERSION, createNewGame, emptyShipState, grantShipInPlace, type GameState, type Quality } from '../progression/state';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (v: unknown, d: number, min: number, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), min, max) : d);

/**
 * Converte um save qualquer (de qualquer versão) em um estado válido, ou null se não der.
 * Conteúdo novo no catálogo é adicionado; peças/naves removidas do catálogo são descartadas sem quebrar o resto.
 */
export function migrate(raw: unknown): GameState | null {
  if (!isObj(raw) || typeof raw.schemaVersion !== 'number') return null;
  if (raw.schemaVersion < 1 || raw.schemaVersion > SAVE_VERSION) return null;
  // Futuras migrações entram aqui, em cadeia: if (v === 1) { ...; v = 2 }
  return sanitize(raw);
}

function sanitize(r: Record<string, unknown>): GameState {
  const s = createNewGame();
  s.parts = []; s.nextUid = 1;
  for (const def of allShips()) s.ships[def.id] = emptyShipState(def.id);

  const pl = isObj(r.player) ? r.player : {};
  s.player = {
    level: int(pl.level, 1, 1, BALANCE.maxPlayerLevel),
    xp: int(pl.xp, 0, 0, 1e9),
    credits: int(pl.credits, BALANCE.startCredits, 0, 1e12),
  };

  const seen = new Set<string>();
  let maxUid = 0;
  for (const p of Array.isArray(r.parts) ? r.parts : []) {
    if (!isObj(p) || typeof p.uid !== 'string' || typeof p.defId !== 'string' || seen.has(p.uid)) continue;
    const def = getPart(p.defId);
    if (!def) continue; // peça removida do catálogo
    seen.add(p.uid);
    s.parts.push({ uid: p.uid, defId: p.defId, level: int(p.level, 1, 1, partMaxLevel(def.rarity)) });
    const n = /^p(\d+)$/.exec(p.uid);
    if (n) maxUid = Math.max(maxUid, Number(n[1]));
  }
  s.nextUid = Math.max(int(r.nextUid, 1, 1, 1e12), maxUid + 1);

  const used = new Set<string>();
  const ships = isObj(r.ships) ? r.ships : {};
  for (const def of allShips()) {
    const saved = ships[def.id];
    if (!isObj(saved)) continue;
    const st = s.ships[def.id];
    st.owned = saved.owned === true;
    st.level = int(saved.level, 1, 1, BALANCE.maxShipLevel);
    st.xp = int(saved.xp, 0, 0, 1e9);
    const lo = isObj(saved.loadout) ? saved.loadout : {};
    for (const slot of def.slots) {
      const uid = lo[slot.id];
      if (typeof uid !== 'string' || used.has(uid) || !st.owned) continue;
      const inst = s.parts.find((p) => p.uid === uid);
      const pdef = inst && getPart(inst.defId);
      if (!inst || !pdef || pdef.category !== slot.category) continue;
      used.add(uid);
      st.loadout[slot.id] = uid;
    }
  }
  for (const def of allShips()) if (def.price === 0 && !s.ships[def.id].owned) grantShipInPlace(s, def.id); // nave inicial nunca se perde

  s.selectedShipId = typeof r.selectedShipId === 'string' && getShip(r.selectedShipId) ? r.selectedShipId : allShips().find((d) => s.ships[d.id].owned)!.id;
  for (const [track, e] of Object.entries(isObj(r.records) ? r.records : {})) {
    if (!isObj(e)) continue;
    const rec: { bestLapMs?: number; bestRaceMs?: number } = {};
    if (typeof e.bestLapMs === 'number' && e.bestLapMs > 0) rec.bestLapMs = e.bestLapMs;
    if (typeof e.bestRaceMs === 'number' && e.bestRaceMs > 0) rec.bestRaceMs = e.bestRaceMs;
    s.records[track] = rec;
  }
  const q = isObj(r.settings) ? r.settings.quality : undefined;
  s.settings.quality = (['auto', 'low', 'medium', 'high'] as const).includes(q as Quality) ? (q as Quality) : 'auto';
  return s;
}

export const exportSave = (s: GameState): string => JSON.stringify(s, null, 2);
export function importSave(text: string): GameState | null {
  try { return migrate(JSON.parse(text)); } catch { return null; }
}
