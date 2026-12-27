import test from 'node:test';
import assert from 'node:assert/strict';
import { GameStore } from '../src/core/gameStore';
import * as C from '../src/progression/commands';
import { SAVE_VERSION, createNewGame, loadoutIssues } from '../src/progression/state';
import { exportSave, importSave, migrate } from '../src/save/schema';
import { MemoryStore } from '../src/save/store';
import { must, rich } from './helpers';

test('o save sobrevive ao ciclo salvar → carregar sem perder nada', async () => {
  let s = must(C.buyShip(rich({ credits: 20000 }), 'nova7'));
  s = must(C.upgradePart(s, s.ships.nova7.loadout.engines!));
  s = must(C.addShipXp(s, 'nova7', 700));
  s.records.pista1 = { bestLapMs: 61234, bestRaceMs: 190000 };
  s.settings.quality = 'high';
  const store = new MemoryStore();
  await store.save(s);
  assert.deepEqual(migrate(await store.load()), s);
});

test('GameStore salva só quando o comando dá certo', async () => {
  const store = new MemoryStore();
  const g = new GameStore(createNewGame(), store, 0);
  const bad = g.run((x) => C.buyPart(x, 'eng_plasma'));
  assert.equal(bad.ok, false);
  assert.equal(await store.load(), null);
  assert.equal(g.run((x) => C.addCredits(x, 777)).ok, true);
  await g.flush();
  assert.equal(migrate(await store.load())!.player.credits, createNewGame().player.credits + 777);
});

test('entradas inválidas ou de versão futura não quebram: viram null', () => {
  for (const bad of [null, undefined, 5, 'x', [], {}, { schemaVersion: 'a' }, { schemaVersion: 0 }, { schemaVersion: SAVE_VERSION + 1 }]) assert.equal(migrate(bad), null);
  assert.equal(importSave('{não é json'), null);
});

test('save corrompido é saneado: números absurdos, peças fantasmas e encaixes inválidos', () => {
  const s = rich();
  const raw = JSON.parse(JSON.stringify(s));
  raw.player.credits = -50;
  raw.player.level = 9999;
  raw.parts.push({ uid: 'p900', defId: 'peca_removida', level: 3 }, { uid: 'p901', defId: 'eng_ion', level: 99 }, { uid: 'p901', defId: 'eng_ion', level: 1 });
  raw.ships.vanguard1.loadout.wings = 'p900';          // peça que não existe mais
  raw.ships.vanguard1.loadout.equipment2 = raw.ships.vanguard1.loadout.engines; // mesma peça em dois encaixes / categoria errada
  raw.ships.vanguard1.level = -4;
  raw.settings.quality = 'ultra';
  const m = migrate(raw)!;
  assert.equal(m.player.credits, 0);
  assert.equal(m.player.level, 50);
  assert.equal(m.ships.vanguard1.loadout.wings, null);
  assert.equal(m.ships.vanguard1.loadout.equipment2, null);
  assert.equal(m.ships.vanguard1.level, 1);
  assert.equal(m.settings.quality, 'auto');
  assert.equal(m.parts.find((p) => p.defId === 'peca_removida'), undefined);
  assert.equal(m.parts.filter((p) => p.uid === 'p901').length, 1);
  assert.equal(m.parts.find((p) => p.uid === 'p901')!.level, 5); // limitado ao máximo da raridade comum
  assert.ok(m.nextUid > 901);
});

test('save sem nave inicial recebe a nave inicial de volta; conteúdo novo é adicionado', () => {
  const raw = JSON.parse(JSON.stringify(createNewGame()));
  delete raw.ships.vanguard1;
  delete raw.ships.basalt; // como se a Basalt fosse conteúdo novo, ausente no save antigo
  raw.selectedShipId = 'nave_que_sumiu';
  const m = migrate(raw)!;
  assert.equal(m.ships.vanguard1.owned, true);
  assert.deepEqual(loadoutIssues(m, 'vanguard1'), []);
  assert.equal(m.ships.basalt.owned, false);
  assert.equal(m.selectedShipId, 'vanguard1');
});

test('exportar → importar devolve o mesmo estado', () => {
  const s = must(C.addPlayerXp(rich(), 900));
  assert.deepEqual(importSave(exportSave(s)), s);
});
