import { getPart, getShip } from '../data/catalog';
import type { ShipDef } from '../data/schema';
import { partInstance, type GameState, type ShipState } from '../progression/state';
import { computeStats, type EquippedPart } from '../ships/stats';
import type { StatBlock } from '../core/types';

export interface Fit { slotId: string; defId: string; level: number; uid: string | null }
export interface ShipView { def: ShipDef; st: ShipState; owned: boolean; fitted: Fit[] }

/** O que mostrar de uma nave: a montagem real (se é sua) ou a montagem padrão (prévia de uma nave ainda bloqueada). */
export function shipView(s: GameState, shipId: string): ShipView {
  const def = getShip(shipId)!, st = s.ships[shipId], fitted: Fit[] = [];
  if (st.owned) {
    for (const slot of def.slots) {
      const uid = st.loadout[slot.id], inst = uid ? partInstance(s, uid) : undefined;
      if (uid && inst) fitted.push({ slotId: slot.id, defId: inst.defId, level: inst.level, uid });
    }
  } else for (const [slotId, defId] of Object.entries(def.defaultLoadout)) fitted.push({ slotId, defId, level: 1, uid: null });
  return { def, st, owned: st.owned, fitted };
}
export const toEquipped = (f: readonly Fit[]): EquippedPart[] => f.flatMap((x) => { const d = getPart(x.defId); return d ? [{ def: d, level: x.level }] : []; });
export const viewStats = (v: ShipView): StatBlock => computeStats(v.def, v.st.level, toEquipped(v.fitted));
export const withPart = (v: ShipView, slotId: string, defId: string, level: number): Fit[] => [...v.fitted.filter((f) => f.slotId !== slotId), { slotId, defId, level, uid: null }];
export const signature = (v: ShipView): string => `${v.def.id}|${v.fitted.map((f) => `${f.slotId}:${f.defId}`).join(',')}`;
