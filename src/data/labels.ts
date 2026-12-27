import type { Category, Rarity, ShipClass, StatKey } from '../core/types';
export const STAT_LABEL: Record<StatKey, string> = {
  topSpeed: 'Velocidade Máxima', acceleration: 'Aceleração', handling: 'Manobrabilidade', turbo: 'Turbo',
  durability: 'Resistência', energy: 'Energia', stability: 'Estabilidade', efficiency: 'Eficiência',
};
export const RARITY_LABEL: Record<Rarity, string> = { common: 'Comum', uncommon: 'Incomum', rare: 'Rara', epic: 'Épica', legendary: 'Lendária' };
export const CATEGORY_LABEL: Record<Category, string> = {
  fuselage: 'Corpo', wings: 'Asas', engines: 'Motores', thrusters: 'Propulsores', cockpit: 'Cabine', equipment: 'Equipamentos', reactor: 'Reator',
};
export const CLASS_LABEL: Record<ShipClass, string> = { balanced: 'Equilíbrio', speed: 'Velocidade', endurance: 'Resistência' };
