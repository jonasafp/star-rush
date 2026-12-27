import type { Category, Rarity, ShipClass, StatBlock, StatProfile } from '../core/types';

export interface PartDef {
  id: string;
  name: string;
  category: Category;
  rarity: Rarity;
  description: string;
  /** Vantagens (+) e desvantagens (−) como fração do orçamento da peça. */
  profile: StatProfile;
  price: number;
  requiredPlayerLevel: number;
  /** Se definido, só encaixa em naves dessas classes. */
  classes?: ShipClass[];
  /** Efeito especial (épica ou superior). Só a estrutura por enquanto; a corrida aplicará depois. */
  effect?: { id: string; description: string };
  /** Chave resolvida pelo gerenciador de recursos (procedural agora, GLB depois). */
  modelId: string;
}

export interface SlotDef {
  id: string;
  category: Category;
  label: string;
  required: boolean;
}

export interface ShipDef {
  id: string;
  name: string;
  class: ShipClass;
  description: string;
  base: StatBlock;
  slots: SlotDef[];
  price: number;
  requiredPlayerLevel: number;
  /** slot → id da peça entregue junto com a nave. */
  defaultLoadout: Record<string, string>;
  modelId: string;
  /** Cores do cel shading (hex). */
  palette: { primary: string; secondary: string; dark: string; glow: string; glass: string };
}
