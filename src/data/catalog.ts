import { CATEGORIES, RARITIES, STATS } from '../core/types';
import type { PartDef, ShipDef } from './schema';
import { PARTS } from './parts';
import { SHIPS } from './ships';

const partMap = new Map(PARTS.map((p) => [p.id, p]));
const shipMap = new Map(SHIPS.map((s) => [s.id, s]));

export const getPart = (id: string): PartDef | undefined => partMap.get(id);
export const getShip = (id: string): ShipDef | undefined => shipMap.get(id);
export const allParts = (): readonly PartDef[] => PARTS;
export const allShips = (): readonly ShipDef[] => SHIPS;

/** Confere regras de design dos dados. Retorna a lista de problemas (vazia = íntegro). */
export function validateCatalog(parts: readonly PartDef[] = PARTS, ships: readonly ShipDef[] = SHIPS): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  const byId = new Map(parts.map((p) => [p.id, p]));
  for (const p of parts) {
    if (seen.has(p.id)) issues.push(`peça duplicada: ${p.id}`);
    seen.add(p.id);
    if (!CATEGORIES.includes(p.category)) issues.push(`${p.id}: categoria inválida`);
    if (!RARITIES.includes(p.rarity)) issues.push(`${p.id}: raridade inválida`);
    const w = Object.entries(p.profile) as [string, number][];
    if (w.some(([k, v]) => !(STATS as readonly string[]).includes(k) || v < -1 || v > 1)) issues.push(`${p.id}: perfil inválido`);
    const sum = w.reduce((a, [, v]) => a + Math.abs(v), 0);
    if (sum < 0.6 || sum > 1.3) issues.push(`${p.id}: soma dos pesos fora de 0.6–1.3 (${sum.toFixed(2)})`);
    if (!w.some(([, v]) => v > 0) || !w.some(([, v]) => v < 0)) issues.push(`${p.id}: precisa de ao menos uma vantagem e uma desvantagem`);
    if (p.price <= 0) issues.push(`${p.id}: preço inválido`);
    if (p.effect && RARITIES.indexOf(p.rarity) < RARITIES.indexOf('epic')) issues.push(`${p.id}: efeito só a partir de épica`);
  }
  const shipIds = new Set<string>();
  for (const s of ships) {
    if (shipIds.has(s.id)) issues.push(`nave duplicada: ${s.id}`);
    shipIds.add(s.id);
    const slots = new Map(s.slots.map((x) => [x.id, x]));
    if (slots.size !== s.slots.length) issues.push(`${s.id}: slots duplicados`);
    for (const st of STATS) if (!(st in s.base)) issues.push(`${s.id}: falta base.${st}`);
    for (const [slotId, partId] of Object.entries(s.defaultLoadout)) {
      const slot = slots.get(slotId);
      const part = byId.get(partId);
      if (!slot) issues.push(`${s.id}: slot inexistente ${slotId}`);
      else if (!part) issues.push(`${s.id}: peça inexistente ${partId}`);
      else {
        if (part.category !== slot.category) issues.push(`${s.id}: ${partId} não é ${slot.category}`);
        if (part.classes && !part.classes.includes(s.class)) issues.push(`${s.id}: ${partId} incompatível com a classe`);
      }
    }
    for (const slot of s.slots) if (slot.required && !s.defaultLoadout[slot.id]) issues.push(`${s.id}: slot obrigatório vazio ${slot.id}`);
  }
  return issues;
}
