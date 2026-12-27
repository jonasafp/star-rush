import type { Category, Rarity } from '../core/types';
import type { PartDef } from './schema';

/** Todos os números de equilíbrio do jogo ficam aqui, separados da lógica. */
export const BALANCE = {
  statMax: 1000,
  /** Orçamento de pontos de atributo de uma peça comum nível 1, por categoria. */
  partBudget: { fuselage: 300, wings: 260, engines: 300, thrusters: 180, cockpit: 200, equipment: 160, reactor: 240 } as Record<Category, number>,
  rarityPower: { common: 1, uncommon: 1.15, rare: 1.35, epic: 1.6, legendary: 2 } as Record<Rarity, number>,
  rarityMaxLevel: { common: 5, uncommon: 6, rare: 8, epic: 10, legendary: 12 } as Record<Rarity, number>,
  rarityCost: { common: 1, uncommon: 1.34, rare: 1.79, epic: 2.45, legendary: 3.46 } as Record<Rarity, number>,
  partLevelGrowth: 0.08,
  upgradeBase: 300,
  upgradeGrowth: 1.35,
  shipLevelBonus: 0.03,
  maxShipLevel: 20,
  maxPlayerLevel: 50,
  shipXpToNext: (level: number): number => 200 * level,
  playerXpToNext: (level: number): number => 400 * level,
  startCredits: 5000,
};

export const partMaxLevel = (r: Rarity): number => BALANCE.rarityMaxLevel[r];
export const upgradeCost = (def: Pick<PartDef, 'rarity'>, level: number): number =>
  Math.round((BALANCE.upgradeBase * BALANCE.rarityCost[def.rarity] * BALANCE.upgradeGrowth ** (level - 1)) / 10) * 10;
