import test from 'node:test';
import assert from 'node:assert/strict';
import { RARITIES, STATS } from '../src/core/types';
import { BALANCE, partMaxLevel, upgradeCost } from '../src/data/balance';
import { allParts, allShips, getPart, getShip } from '../src/data/catalog';
import { buyShip, equipPart, buyPart } from '../src/progression/commands';
import { equippedParts, shipStats } from '../src/progression/state';
import { computeStats, partBudget, partContribution } from '../src/ships/stats';
import { must, rich } from './helpers';

const part = (id: string) => getPart(id)!;

test('orçamento cresce com raridade e com nível', () => {
  const base = part('eng_ion');
  const vals = RARITIES.map((r) => partBudget({ ...base, rarity: r }, 1));
  assert.deepEqual([...vals].sort((a, b) => a - b), vals);
  assert.ok(partBudget(base, 5) > partBudget(base, 1));
});

test('a contribuição respeita vantagens e desvantagens do perfil', () => {
  const c = partContribution(part('eng_plasma'), 1);
  assert.ok(c.acceleration > 0 && c.topSpeed > 0);
  assert.ok(c.efficiency < 0 && c.durability < 0);
  assert.equal(c.handling, 0);
});

test('trocar asas é uma escolha real: Largas ganham curva e perdem velocidade', () => {
  const ship = getShip('vanguard1')!;
  const rest = ['fus_standard', 'eng_ion', 'thr_maneuver', 'cab_standard', 'rea_compact', 'equ_stabilizer'].map((id) => ({ def: part(id), level: 1 }));
  const delta = computeStats(ship, 1, [...rest, { def: part('wing_delta'), level: 1 }]);
  const wide = computeStats(ship, 1, [...rest, { def: part('wing_wide'), level: 1 }]);
  assert.ok(wide.handling > delta.handling && wide.topSpeed < delta.topSpeed);
});

test('atributos sempre entre 0 e o máximo, para qualquer troca de uma peça', () => {
  let s = rich();
  for (const def of allShips()) if (!s.ships[def.id].owned) s = must(buyShip(s, def.id));
  for (const ship of allShips()) {
    const base = equippedParts(s, ship.id);
    for (const p of allParts()) {
      const swapped = [...base.filter((b) => b.def.category !== p.category), { def: p, level: partMaxLevel(p.rarity) }];
      const st = computeStats(ship, BALANCE.maxShipLevel, swapped);
      for (const k of STATS) assert.ok(Number.isInteger(st[k]) && st[k] >= 0 && st[k] <= BALANCE.statMax, `${ship.id}/${p.id}/${k}=${st[k]}`);
    }
  }
});

test('as naves têm identidade: Nova-7 é a mais rápida, Basalt a mais resistente, Vanguard equilibra', () => {
  let s = rich();
  s = must(buyShip(s, 'nova7')); s = must(buyShip(s, 'basalt'));
  const v = shipStats(s, 'vanguard1'), n = shipStats(s, 'nova7'), b = shipStats(s, 'basalt');
  assert.ok(n.topSpeed > v.topSpeed && n.topSpeed > b.topSpeed);
  assert.ok(b.durability > v.durability && b.durability > n.durability);
  for (const st of [v, n, b]) for (const k of STATS) assert.ok(st[k] >= 250 && st[k] <= 900, `fora da faixa: ${k}=${st[k]}`);
});

test('equipar a peça melhor muda os atributos na direção esperada', () => {
  let s = rich();
  const before = shipStats(s, 'vanguard1');
  s = must(buyPart(s, 'eng_plasma'));
  s = must(equipPart(s, 'vanguard1', 'engines', s.parts.at(-1)!.uid));
  const after = shipStats(s, 'vanguard1');
  assert.ok(after.acceleration > before.acceleration && after.efficiency < before.efficiency);
});

test('subir o nível da nave aumenta os atributos; melhorar a peça também', () => {
  let s = rich();
  const a = shipStats(s, 'vanguard1');
  s.ships.vanguard1.level = 5;
  assert.ok(shipStats(s, 'vanguard1').topSpeed > a.topSpeed);
  const e = part('eng_ion');
  assert.ok(partContribution(e, 3).topSpeed > partContribution(e, 1).topSpeed);
});

test('custo de melhoria cresce com o nível e com a raridade', () => {
  const c = part('eng_ion'), r = part('eng_plasma');
  assert.ok(upgradeCost(c, 2) > upgradeCost(c, 1));
  assert.ok(upgradeCost(r, 1) > upgradeCost(c, 1));
});
