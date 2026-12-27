import test from 'node:test';
import assert from 'node:assert/strict';
import { allParts, allShips, validateCatalog } from '../src/data/catalog';

test('o catálogo atual está íntegro', () => assert.deepEqual(validateCatalog(), []));

test('o validador detecta peça sem desvantagem, peso absurdo e efeito em peça comum', () => {
  const p = structuredClone([...allParts()]);
  p[0].profile = { topSpeed: 0.5 };
  p[1].profile = { topSpeed: 1, handling: -1 };
  p[2].effect = { id: 'x', description: 'y' };
  const issues = validateCatalog(p, [...allShips()]).join('|');
  assert.match(issues, /precisa de ao menos uma vantagem e uma desvantagem/);
  assert.match(issues, /soma dos pesos/);
  assert.match(issues, /efeito só a partir de épica/);
});

test('o validador detecta default inválido na nave', () => {
  const ships = structuredClone([...allShips()]);
  ships[0].defaultLoadout.wings = 'eng_ion';
  ships[1].defaultLoadout.reactor = 'nao_existe';
  delete ships[2].defaultLoadout.engines;
  const issues = validateCatalog([...allParts()], ships).join('|');
  assert.match(issues, /não é wings/);
  assert.match(issues, /peça inexistente/);
  assert.match(issues, /slot obrigatório vazio/);
});

test('conteúdo mínimo da primeira versão', () => {
  const n = (c: string) => allParts().filter((p) => p.category === c).length;
  assert.equal(allShips().length, 3);
  assert.ok(n('fuselage') >= 2 && n('wings') >= 3 && n('engines') >= 3 && n('cockpit') >= 2 && n('equipment') >= 3);
});
