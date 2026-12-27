import test from 'node:test';
import assert from 'node:assert/strict';
import { allShips, getPart, getShip } from '../src/data/catalog';
import { BALANCE, partMaxLevel, upgradeCost } from '../src/data/balance';
import * as C from '../src/progression/commands';
import { createNewGame, loadoutIssues, partInstance, partUsage, type GameState } from '../src/progression/state';
import { must, mulberry32, rich } from './helpers';

const err = (r: { ok: boolean; error?: string }) => (r.ok ? 'ok' : r.error);
const newestUid = (s: GameState) => s.parts.at(-1)!.uid;

test('novo jogo: nave inicial montada, resto bloqueado, créditos iniciais', () => {
  const s = createNewGame();
  assert.equal(s.player.credits, BALANCE.startCredits);
  assert.equal(s.ships.vanguard1.owned, true);
  assert.equal(s.ships.nova7.owned, false);
  assert.deepEqual(loadoutIssues(s, 'vanguard1'), []);
  assert.deepEqual(loadoutIssues(s, 'nova7'), ['nave não desbloqueada']);
});

test('comandos não alteram o estado recebido', () => {
  const s = rich();
  const snapshot = JSON.stringify(s);
  C.buyPart(s, 'eng_eco'); C.buyShip(s, 'nova7'); C.addCredits(s, 99); C.addShipXp(s, 'vanguard1', 500);
  assert.equal(JSON.stringify(s), snapshot);
});

test('comprar peça: bloqueio por nível, falta de créditos e sucesso', () => {
  const low = createNewGame();
  assert.equal(err(C.buyPart(low, 'eng_plasma')), 'LOCKED');
  const poor = rich({ credits: 10 });
  assert.equal(err(C.buyPart(poor, 'eng_ion')), 'NOT_ENOUGH_CREDITS');
  const s = must(C.buyPart(rich({ credits: 5000 }), 'eng_ion'));
  assert.equal(s.player.credits, 5000 - getPart('eng_ion')!.price);
  assert.equal(partInstance(s, newestUid(s))!.defId, 'eng_ion');
  assert.equal(err(C.buyPart(s, 'nao_existe')), 'NOT_FOUND');
});

test('comprar nave entrega as peças padrão já montadas', () => {
  const s0 = createNewGame();
  assert.equal(err(C.buyShip(s0, 'nova7')), 'LOCKED');
  assert.equal(err(C.buyShip(rich({ credits: 1 }), 'nova7')), 'NOT_ENOUGH_CREDITS');
  const s = must(C.buyShip(rich({ credits: 8000 }), 'nova7'));
  assert.equal(s.player.credits, 0);
  assert.equal(s.ships.nova7.owned, true);
  assert.deepEqual(loadoutIssues(s, 'nova7'), []);
  assert.equal(err(C.buyShip(s, 'nova7')), 'ALREADY_OWNED');
});

test('equipar: categoria errada, peça de outra nave, nave bloqueada e troca válida', () => {
  let s = must(C.buyShip(rich(), 'nova7'));
  const novaWings = s.ships.nova7.loadout.wings!;
  assert.equal(err(C.equipPart(s, 'vanguard1', 'engines', s.ships.vanguard1.loadout.wings!)), 'WRONG_CATEGORY');
  assert.equal(err(C.equipPart(s, 'vanguard1', 'wings', novaWings)), 'IN_USE');
  assert.equal(err(C.equipPart(createNewGame(), 'nova7', 'wings', 'p1')), 'NOT_OWNED');
  assert.equal(err(C.equipPart(s, 'vanguard1', 'asas_inexistentes', novaWings)), 'NOT_FOUND');
  s = must(C.buyPart(s, 'wing_wide'));
  const uid = newestUid(s);
  s = must(C.equipPart(s, 'vanguard1', 'wings', uid));
  assert.equal(s.ships.vanguard1.loadout.wings, uid);
  assert.deepEqual(partUsage(s, uid), { shipId: 'vanguard1', slotId: 'wings' });
});

test('mover equipamento entre os dois encaixes da mesma nave não duplica a peça', () => {
  let s = rich();
  const uid = s.ships.vanguard1.loadout.equipment1!;
  s = must(C.equipPart(s, 'vanguard1', 'equipment2', uid));
  assert.equal(s.ships.vanguard1.loadout.equipment1, null);
  assert.equal(s.ships.vanguard1.loadout.equipment2, uid);
});

test('desequipar deixa a nave incompleta e impede a corrida', () => {
  let s = rich();
  s = must(C.unequipPart(s, 'vanguard1', 'engines'));
  assert.deepEqual(loadoutIssues(s, 'vanguard1'), ['falta: Motores']);
  assert.equal(err(C.unequipPart(s, 'vanguard1', 'engines')), 'NOT_FOUND');
  s = must(C.unequipPart(s, 'vanguard1', 'equipment1')); // opcional: sem problema
  assert.deepEqual(loadoutIssues(s, 'vanguard1'), ['falta: Motores']);
});

test('melhorar peça: cobra o custo, sobe 1 nível e respeita o máximo', () => {
  let s = rich({ credits: 100000 });
  const uid = s.ships.vanguard1.loadout.engines!;
  const def = getPart('eng_ion')!;
  const cost = upgradeCost(def, 1);
  s = must(C.upgradePart(s, uid));
  assert.equal(partInstance(s, uid)!.level, 2);
  assert.equal(s.player.credits, 100000 - cost);
  while (partInstance(s, uid)!.level < partMaxLevel(def.rarity)) s = must(C.upgradePart(s, uid));
  assert.equal(err(C.upgradePart(s, uid)), 'MAX_LEVEL');
  assert.equal(err(C.upgradePart(rich({ credits: 1 }), uid)), 'NOT_ENOUGH_CREDITS');
});

test('XP: sobe vários níveis de uma vez, guarda o resto e trava no máximo', () => {
  let s = createNewGame();
  s = must(C.addShipXp(s, 'vanguard1', 200 + 400 + 50)); // nv1→2→3 com 50 sobrando
  assert.deepEqual([s.ships.vanguard1.level, s.ships.vanguard1.xp], [3, 50]);
  s = must(C.addShipXp(s, 'vanguard1', 1e9));
  assert.deepEqual([s.ships.vanguard1.level, s.ships.vanguard1.xp], [BALANCE.maxShipLevel, 0]);
  s = must(C.addPlayerXp(s, 400));
  assert.deepEqual([s.player.level, s.player.xp], [2, 0]);
  assert.equal(err(C.addShipXp(s, 'nova7', 10)), 'NOT_OWNED');
});

test('créditos nunca ficam negativos', () => assert.equal(must(C.addCredits(createNewGame(), -1e9)).player.credits, 0));

test('propriedades: 3000 comandos aleatórios mantêm o estado consistente', () => {
  const rnd = mulberry32(42);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  let s = createNewGame();
  const ids = ['vanguard1', 'nova7', 'basalt'];
  const partIds = ['fus_standard', 'fus_light', 'wing_delta', 'wing_wide', 'wing_blade', 'eng_ion', 'eng_eco', 'eng_plasma', 'thr_maneuver', 'thr_boost', 'cab_standard', 'cab_aero', 'rea_compact', 'rea_surge', 'equ_stabilizer', 'equ_shield', 'equ_capacitor'];
  for (let i = 0; i < 3000; i++) {
    const ship = getShip(pick(ids))!;
    const slot = pick(ship.slots).id;
    const uid = s.parts.length ? pick(s.parts).uid : 'x';
    const cmds: (() => ReturnType<typeof C.buyPart>)[] = [
      () => C.buyPart(s, pick(partIds)), () => C.buyShip(s, ship.id), () => C.equipPart(s, ship.id, slot, uid),
      () => C.unequipPart(s, ship.id, slot), () => C.upgradePart(s, uid), () => C.addCredits(s, 500), () => C.addPlayerXp(s, 300), () => C.addShipXp(s, ship.id, 150),
    ];
    const r = pick(cmds)();
    if (r.ok) s = r.value;
    assert.ok(s.player.credits >= 0 && Number.isFinite(s.player.credits));
  }
  const seen = new Set<string>();
  for (const def of allShips()) for (const [slotId, uid] of Object.entries(s.ships[def.id].loadout)) {
    if (!uid) continue;
    assert.ok(s.ships[def.id].owned, 'nave não possuída com peças');
    assert.ok(!seen.has(uid), `peça ${uid} em dois lugares`);
    seen.add(uid);
    const inst = partInstance(s, uid)!;
    assert.ok(inst, `peça ${uid} inexistente`);
    assert.equal(getPart(inst.defId)!.category, def.slots.find((x) => x.id === slotId)!.category);
  }
  for (const p of s.parts) assert.ok(p.level >= 1 && p.level <= partMaxLevel(getPart(p.defId)!.rarity));
  assert.equal(new Set(s.parts.map((p) => p.uid)).size, s.parts.length);
});
