import { fail, ok, type Result } from '../core/types';
import { BALANCE, partMaxLevel, upgradeCost } from '../data/balance';
import { getPart, getShip } from '../data/catalog';
import { grantShipInPlace, partInstance, partUsage, type GameState, type Quality } from './state';

/**
 * Comandos puros: recebem o estado e devolvem um NOVO estado (ou um erro com motivo).
 * Nenhum deles altera o estado recebido nem deixa créditos negativos.
 */
const clone = (s: GameState): GameState => structuredClone(s);
const nameOf = (shipId: string): string => getShip(shipId)?.name ?? shipId;

export function selectShip(s: GameState, shipId: string): Result<GameState> {
  if (!getShip(shipId)) return fail('NOT_FOUND', 'Nave inexistente.');
  const n = clone(s);
  n.selectedShipId = shipId;
  return ok(n);
}

export function buyShip(s: GameState, shipId: string): Result<GameState> {
  const def = getShip(shipId);
  if (!def) return fail('NOT_FOUND', 'Nave inexistente.');
  if (s.ships[shipId].owned) return fail('ALREADY_OWNED', 'Você já tem esta nave.');
  if (s.player.level < def.requiredPlayerLevel) return fail('LOCKED', `Requer nível de piloto ${def.requiredPlayerLevel}.`);
  if (s.player.credits < def.price) return fail('NOT_ENOUGH_CREDITS', 'Créditos insuficientes.');
  const n = clone(s);
  n.player.credits -= def.price;
  grantShipInPlace(n, shipId);
  return ok(n);
}

export function buyPart(s: GameState, defId: string): Result<GameState> {
  const def = getPart(defId);
  if (!def) return fail('NOT_FOUND', 'Peça inexistente.');
  if (s.player.level < def.requiredPlayerLevel) return fail('LOCKED', `Requer nível de piloto ${def.requiredPlayerLevel}.`);
  if (s.player.credits < def.price) return fail('NOT_ENOUGH_CREDITS', 'Créditos insuficientes.');
  const n = clone(s);
  n.player.credits -= def.price;
  n.parts.push({ uid: `p${n.nextUid++}`, defId, level: 1 });
  return ok(n);
}

export function equipPart(s: GameState, shipId: string, slotId: string, uid: string): Result<GameState> {
  const ship = getShip(shipId);
  if (!ship) return fail('NOT_FOUND', 'Nave inexistente.');
  if (!s.ships[shipId].owned) return fail('NOT_OWNED', 'Nave não desbloqueada.');
  const slot = ship.slots.find((x) => x.id === slotId);
  if (!slot) return fail('NOT_FOUND', 'Encaixe inexistente nesta nave.');
  const inst = partInstance(s, uid);
  const def = inst && getPart(inst.defId);
  if (!inst || !def) return fail('NOT_FOUND', 'Peça não está no seu inventário.');
  if (def.category !== slot.category) return fail('WRONG_CATEGORY', `${def.name} não encaixa em ${slot.label}.`);
  if (def.classes && !def.classes.includes(ship.class)) return fail('INCOMPATIBLE', `${def.name} é incompatível com ${ship.name}.`);
  const use = partUsage(s, uid);
  if (use && use.shipId !== shipId) return fail('IN_USE', `${def.name} está equipada em ${nameOf(use.shipId)}.`);
  const n = clone(s);
  if (use) n.ships[shipId].loadout[use.slotId] = null; // mover entre encaixes da mesma nave
  n.ships[shipId].loadout[slotId] = uid;
  return ok(n);
}

export function unequipPart(s: GameState, shipId: string, slotId: string): Result<GameState> {
  const st = s.ships[shipId];
  if (!st || !(slotId in st.loadout)) return fail('NOT_FOUND', 'Encaixe inexistente.');
  if (!st.loadout[slotId]) return fail('NOT_FOUND', 'O encaixe já está vazio.');
  const n = clone(s);
  n.ships[shipId].loadout[slotId] = null;
  return ok(n);
}

export function upgradePart(s: GameState, uid: string): Result<GameState> {
  const inst = partInstance(s, uid);
  const def = inst && getPart(inst.defId);
  if (!inst || !def) return fail('NOT_FOUND', 'Peça inexistente.');
  if (inst.level >= partMaxLevel(def.rarity)) return fail('MAX_LEVEL', 'A peça já está no nível máximo.');
  const cost = upgradeCost(def, inst.level);
  if (s.player.credits < cost) return fail('NOT_ENOUGH_CREDITS', 'Créditos insuficientes.');
  const n = clone(s);
  n.player.credits -= cost;
  (partInstance(n, uid) as { level: number }).level += 1;
  return ok(n);
}

function levelUp(level: number, xp: number, max: number, need: (l: number) => number): { level: number; xp: number } {
  while (level < max && xp >= need(level)) { xp -= need(level); level++; }
  return { level, xp: level >= max ? 0 : xp };
}

export function addShipXp(s: GameState, shipId: string, amount: number): Result<GameState> {
  const st = s.ships[shipId];
  if (!st?.owned) return fail('NOT_OWNED', 'Nave não desbloqueada.');
  const n = clone(s);
  Object.assign(n.ships[shipId], levelUp(st.level, st.xp + Math.max(0, Math.floor(amount)), BALANCE.maxShipLevel, BALANCE.shipXpToNext));
  return ok(n);
}

export function addPlayerXp(s: GameState, amount: number): Result<GameState> {
  const n = clone(s);
  Object.assign(n.player, levelUp(s.player.level, s.player.xp + Math.max(0, Math.floor(amount)), BALANCE.maxPlayerLevel, BALANCE.playerXpToNext));
  return ok(n);
}

export function addCredits(s: GameState, amount: number): Result<GameState> {
  const n = clone(s);
  n.player.credits = Math.max(0, n.player.credits + Math.floor(amount));
  return ok(n);
}

export function setQuality(s: GameState, q: Quality): Result<GameState> {
  if (!['auto', 'low', 'medium', 'high'].includes(q)) return fail('NOT_FOUND', 'Qualidade inválida.');
  const n = clone(s);
  n.settings.quality = q;
  return ok(n);
}
