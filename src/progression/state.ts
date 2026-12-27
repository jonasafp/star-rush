import { getPart, getShip, allShips } from '../data/catalog';
import { BALANCE } from '../data/balance';
import { computeStats, type EquippedPart } from '../ships/stats';
import type { StatBlock } from '../core/types';

export const SAVE_VERSION = 1;

export interface PartInstance { uid: string; defId: string; level: number }
export interface ShipState { owned: boolean; level: number; xp: number; loadout: Record<string, string | null> }
export interface RecordEntry { bestLapMs?: number; bestRaceMs?: number }
export type Quality = 'auto' | 'low' | 'medium' | 'high';

export interface GameState {
  schemaVersion: number;
  player: { level: number; xp: number; credits: number };
  ships: Record<string, ShipState>;
  parts: PartInstance[];
  selectedShipId: string;
  nextUid: number;
  records: Record<string, RecordEntry>;
  settings: { quality: Quality };
}

export function emptyShipState(shipId: string): ShipState {
  const def = getShip(shipId);
  const loadout: Record<string, string | null> = {};
  for (const slot of def?.slots ?? []) loadout[slot.id] = null;
  return { owned: false, level: 1, xp: 0, loadout };
}

/** Marca a nave como sua e cria as peças que vêm com ela. */
export function grantShipInPlace(s: GameState, shipId: string): void {
  const def = getShip(shipId);
  if (!def) return;
  const st = s.ships[shipId];
  st.owned = true;
  for (const [slotId, partId] of Object.entries(def.defaultLoadout)) {
    const uid = `p${s.nextUid++}`;
    s.parts.push({ uid, defId: partId, level: 1 });
    st.loadout[slotId] = uid;
  }
}

export function createNewGame(): GameState {
  const s: GameState = {
    schemaVersion: SAVE_VERSION,
    player: { level: 1, xp: 0, credits: BALANCE.startCredits },
    ships: {}, parts: [], selectedShipId: '', nextUid: 1, records: {}, settings: { quality: 'auto' },
  };
  for (const def of allShips()) s.ships[def.id] = emptyShipState(def.id);
  for (const def of allShips()) if (def.price === 0) { grantShipInPlace(s, def.id); s.selectedShipId ||= def.id; }
  s.selectedShipId ||= allShips()[0].id;
  return s;
}

export const partInstance = (s: GameState, uid: string): PartInstance | undefined => s.parts.find((p) => p.uid === uid);

/** Onde a peça está equipada (ou null). */
export function partUsage(s: GameState, uid: string): { shipId: string; slotId: string } | null {
  for (const [shipId, st] of Object.entries(s.ships))
    for (const [slotId, u] of Object.entries(st.loadout)) if (u === uid) return { shipId, slotId };
  return null;
}

export function equippedParts(s: GameState, shipId: string): EquippedPart[] {
  const out: EquippedPart[] = [];
  for (const uid of Object.values(s.ships[shipId]?.loadout ?? {})) {
    if (!uid) continue;
    const inst = partInstance(s, uid);
    const def = inst && getPart(inst.defId);
    if (inst && def) out.push({ def, level: inst.level });
  }
  return out;
}

export function shipStats(s: GameState, shipId: string): StatBlock {
  const def = getShip(shipId);
  if (!def) throw new Error(`nave desconhecida: ${shipId}`);
  return computeStats(def, s.ships[shipId].level, equippedParts(s, shipId));
}

/** Problemas que impedem a nave de correr (slots obrigatórios vazios). */
export function loadoutIssues(s: GameState, shipId: string): string[] {
  const def = getShip(shipId);
  const st = s.ships[shipId];
  if (!def || !st) return ['nave inexistente'];
  if (!st.owned) return ['nave não desbloqueada'];
  return def.slots.filter((sl) => sl.required && !st.loadout[sl.id]).map((sl) => `falta: ${sl.label}`);
}
