import { STATS, clamp, emptyStats } from '../core/types';
import type { StatBlock, StatKey } from '../core/types';
import type { PartDef, ShipDef } from '../data/schema';
import { BALANCE } from '../data/balance';

export interface EquippedPart { def: PartDef; level: number }

/** Orçamento de pontos de uma peça: categoria × raridade × nível. Sem aleatoriedade. */
export const partBudget = (def: PartDef, level: number): number =>
  BALANCE.partBudget[def.category] * BALANCE.rarityPower[def.rarity] * (1 + BALANCE.partLevelGrowth * (level - 1));

export function partContribution(def: PartDef, level: number): StatBlock {
  const out = emptyStats();
  const budget = partBudget(def, level);
  for (const k of STATS) out[k] = (def.profile[k] ?? 0) * budget;
  return out;
}

/** Atributos finais (0–1000): base da nave + contribuição das peças, escalados pelo nível da nave. */
export function computeStats(ship: ShipDef, shipLevel: number, parts: readonly EquippedPart[]): StatBlock {
  const out = emptyStats();
  for (const k of STATS) out[k] = ship.base[k];
  for (const p of parts) {
    const c = partContribution(p.def, p.level);
    for (const k of STATS) out[k] += c[k];
  }
  const mult = 1 + BALANCE.shipLevelBonus * (Math.min(shipLevel, BALANCE.maxShipLevel) - 1);
  for (const k of STATS) out[k] = clamp(Math.round(out[k] * mult), 0, BALANCE.statMax);
  return out;
}

/** Quanto cada peça soma/subtrai em um atributo (para tooltips e prévias). */
export function statSources(parts: readonly EquippedPart[], stat: StatKey): { name: string; value: number }[] {
  return parts.map((p) => ({ name: p.def.name, value: Math.round(partContribution(p.def, p.level)[stat]) })).filter((x) => x.value !== 0);
}
