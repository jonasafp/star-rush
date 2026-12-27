import type { PartDef } from './schema';

export const PARTS: PartDef[] = [
  // ---- Corpo
  { id: 'fus_standard', name: 'Fuselagem Padrão', category: 'fuselage', rarity: 'common', price: 900, requiredPlayerLevel: 1, modelId: 'fuselage/standard',
    description: 'Melhora o equilíbrio da nave.', profile: { stability: 0.25, durability: 0.35, handling: 0.2, topSpeed: -0.15 } },
  { id: 'fus_light', name: 'Fuselagem Leve', category: 'fuselage', rarity: 'uncommon', price: 2200, requiredPlayerLevel: 2, modelId: 'fuselage/light',
    description: 'Casco fino: ágil e rápido para sair das curvas, mas frágil.', profile: { acceleration: 0.3, handling: 0.35, topSpeed: 0.15, durability: -0.4 } },
  // ---- Asas
  { id: 'wing_delta', name: 'Asas Delta', category: 'wings', rarity: 'common', price: 800, requiredPlayerLevel: 1, modelId: 'wings/delta',
    description: 'Boas em reta, pesadas nas curvas.', profile: { topSpeed: 0.35, stability: 0.25, handling: -0.2 } },
  { id: 'wing_wide', name: 'Asas Largas', category: 'wings', rarity: 'uncommon', price: 2000, requiredPlayerLevel: 2, modelId: 'wings/wide',
    description: 'Grande área: estabilidade e curvas fechadas, com perda de velocidade final.', profile: { handling: 0.4, stability: 0.35, topSpeed: -0.25 } },
  { id: 'wing_blade', name: 'Asas Lâmina', category: 'wings', rarity: 'rare', price: 4800, requiredPlayerLevel: 3, modelId: 'wings/blade',
    description: 'Lâminas de corte: velocidade e turbo, difíceis de controlar.', profile: { topSpeed: 0.4, turbo: 0.2, stability: -0.3 } },
  // ---- Motores
  { id: 'eng_ion', name: 'Motor Iônico', category: 'engines', rarity: 'common', price: 1000, requiredPlayerLevel: 1, modelId: 'engines/ion',
    description: 'Confiável. Consome bastante energia.', profile: { topSpeed: 0.35, acceleration: 0.3, efficiency: -0.2 } },
  { id: 'eng_eco', name: 'Motor Eco-Fusão', category: 'engines', rarity: 'uncommon', price: 2600, requiredPlayerLevel: 2, modelId: 'engines/eco',
    description: 'Econômico e duradouro, mas lento para acelerar.', profile: { efficiency: 0.4, energy: 0.2, acceleration: -0.2 } },
  { id: 'eng_plasma', name: 'Motor de Plasma', category: 'engines', rarity: 'rare', price: 5500, requiredPlayerLevel: 3, modelId: 'engines/plasma',
    description: 'Aceleração brutal. Esquenta, gasta energia e castiga o casco.', profile: { acceleration: 0.5, topSpeed: 0.25, efficiency: -0.4, durability: -0.1 } },
  // ---- Propulsores
  { id: 'thr_maneuver', name: 'Propulsores de Manobra', category: 'thrusters', rarity: 'common', price: 600, requiredPlayerLevel: 1, modelId: 'thrusters/maneuver',
    description: 'Jatos laterais para curvar melhor.', profile: { handling: 0.3, stability: 0.2, topSpeed: -0.1 } },
  { id: 'thr_boost', name: 'Impulsores de Turbo', category: 'thrusters', rarity: 'uncommon', price: 1800, requiredPlayerLevel: 2, modelId: 'thrusters/boost',
    description: 'Turbo mais forte, com custo de eficiência.', profile: { turbo: 0.5, acceleration: 0.15, efficiency: -0.25 } },
  // ---- Cabine
  { id: 'cab_standard', name: 'Cabine Padrão', category: 'cockpit', rarity: 'common', price: 500, requiredPlayerLevel: 1, modelId: 'cockpit/standard',
    description: 'Visão ampla e blindagem sólida.', profile: { stability: 0.2, durability: 0.2, handling: 0.1, acceleration: -0.1 } },
  { id: 'cab_aero', name: 'Cabine Aerodinâmica', category: 'cockpit', rarity: 'uncommon', price: 1500, requiredPlayerLevel: 2, modelId: 'cockpit/aero',
    description: 'Menos arrasto, menos proteção.', profile: { topSpeed: 0.3, handling: 0.15, durability: -0.25 } },
  // ---- Reator
  { id: 'rea_compact', name: 'Reator Compacto', category: 'reactor', rarity: 'common', price: 700, requiredPlayerLevel: 1, modelId: 'reactor/compact',
    description: 'Energia estável e econômica, turbo fraco.', profile: { energy: 0.4, efficiency: 0.2, turbo: -0.1 } },
  { id: 'rea_surge', name: 'Reator de Surto', category: 'reactor', rarity: 'rare', price: 4200, requiredPlayerLevel: 3, modelId: 'reactor/surge',
    description: 'Picos de potência para turbo, às custas do casco.', profile: { turbo: 0.4, energy: 0.3, durability: -0.2 } },
  // ---- Equipamentos
  { id: 'equ_stabilizer', name: 'Giroestabilizador', category: 'equipment', rarity: 'common', price: 450, requiredPlayerLevel: 1, modelId: 'equipment/stabilizer',
    description: 'Segura a nave em trajetórias difíceis.', profile: { stability: 0.4, handling: 0.1, acceleration: -0.1 } },
  { id: 'equ_shield', name: 'Gerador de Escudo', category: 'equipment', rarity: 'uncommon', price: 1700, requiredPlayerLevel: 2, modelId: 'equipment/shield',
    description: 'Absorve impactos; pesa e drena energia.', profile: { durability: 0.45, topSpeed: -0.1, energy: -0.15 } },
  { id: 'equ_capacitor', name: 'Capacitor Quântico', category: 'equipment', rarity: 'epic', price: 9000, requiredPlayerLevel: 5, modelId: 'equipment/capacitor',
    description: 'Armazena carga de turbo. Frágil.', profile: { turbo: 0.4, energy: 0.3, durability: -0.2 },
    effect: { id: 'turbo_recharge', description: 'O turbo recarrega 10% mais rápido.' } },
];
