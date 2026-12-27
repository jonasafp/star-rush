import type { ShipDef, SlotDef } from './schema';

const SLOTS: SlotDef[] = [
  { id: 'fuselage', category: 'fuselage', label: 'Corpo', required: true },
  { id: 'wings', category: 'wings', label: 'Asas', required: true },
  { id: 'engines', category: 'engines', label: 'Motores', required: true },
  { id: 'thrusters', category: 'thrusters', label: 'Propulsores', required: false },
  { id: 'cockpit', category: 'cockpit', label: 'Cabine', required: true },
  { id: 'reactor', category: 'reactor', label: 'Reator', required: true },
  { id: 'equipment1', category: 'equipment', label: 'Equipamento 1', required: false },
  { id: 'equipment2', category: 'equipment', label: 'Equipamento 2', required: false },
];

export const SHIPS: ShipDef[] = [
  { id: 'vanguard1', name: 'VANGUARD-1', class: 'balanced', price: 0, requiredPlayerLevel: 1, modelId: 'ship/vanguard',
    palette: { primary: '#d81f2a', secondary: '#f3eaee', dark: '#16171f', glow: '#ff8a1f', glass: '#2b3a6b' },
    description: 'Uma nave versátil e confiável, perfeita para pilotos que buscam equilíbrio entre velocidade e controle.',
    base: { topSpeed: 500, acceleration: 520, handling: 500, turbo: 560, durability: 500, energy: 500, stability: 420, efficiency: 520 }, slots: SLOTS,
    defaultLoadout: { fuselage: 'fus_standard', wings: 'wing_delta', engines: 'eng_ion', thrusters: 'thr_maneuver', cockpit: 'cab_standard', reactor: 'rea_compact', equipment1: 'equ_stabilizer' } },
  { id: 'nova7', name: 'NOVA-7', class: 'speed', price: 8000, requiredPlayerLevel: 2, modelId: 'ship/nova',
    palette: { primary: '#2f5fd0', secondary: '#e8edf7', dark: '#14172a', glow: '#33d6ff', glass: '#4aa8d8' },
    description: 'Casco de exploração e combate refeito para corridas: rápida, nervosa e frágil.',
    base: { topSpeed: 520, acceleration: 520, handling: 480, turbo: 520, durability: 500, energy: 460, stability: 440, efficiency: 500 }, slots: SLOTS,
    defaultLoadout: { fuselage: 'fus_light', wings: 'wing_delta', engines: 'eng_ion', thrusters: 'thr_boost', cockpit: 'cab_aero', reactor: 'rea_compact' } },
  { id: 'basalt', name: 'BASALT', class: 'endurance', price: 12000, requiredPlayerLevel: 4, modelId: 'ship/basalt',
    palette: { primary: '#d9a21b', secondary: '#ebe5d2', dark: '#1a1a1e', glow: '#ffd24a', glass: '#7a5a1a' },
    description: 'Blindada e estável: aguenta batidas e mantém a linha, ao custo de velocidade pura.',
    base: { topSpeed: 540, acceleration: 510, handling: 460, turbo: 480, durability: 600, energy: 540, stability: 540, efficiency: 520 }, slots: SLOTS,
    defaultLoadout: { fuselage: 'fus_standard', wings: 'wing_wide', engines: 'eng_eco', thrusters: 'thr_maneuver', cockpit: 'cab_standard', reactor: 'rea_compact', equipment1: 'equ_shield' } },
];
