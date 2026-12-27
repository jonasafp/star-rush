import test from 'node:test';
import assert from 'node:assert/strict';
import { allParts, allShips } from '../src/data/catalog';
import { assembleShip, hasModel, partMesh } from '../src/render/models';
import { bounds, signedVolume, triCount } from '../src/render/mesh';

test('toda peça do catálogo tem modelo 3D', () => { for (const p of allParts()) assert.ok(hasModel(p.modelId), `${p.id} → ${p.modelId}`); });

test('malhas válidas: sem NaN, índices dentro do limite, normais unitárias, faces para fora', () => {
  for (const p of allParts()) {
    const m = partMesh(p.modelId), n = m.mat.length;
    assert.ok(m.pos.every(Number.isFinite) && m.nrm.every(Number.isFinite) && m.out.every(Number.isFinite), `${p.modelId}: NaN`);
    assert.equal(m.pos.length, n * 3); assert.equal(m.nrm.length, n * 3); assert.equal(m.out.length, n * 3);
    assert.ok(m.idx.every((i) => i >= 0 && i < n), `${p.modelId}: índice fora`);
    assert.equal(m.idx.length % 3, 0);
    for (let i = 0; i < n; i++) assert.ok(Math.abs(Math.hypot(m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]) - 1) < 1e-6, `${p.modelId}: normal não unitária`);
    assert.ok(signedVolume(m) > 0, `${p.modelId}: faces voltadas para dentro (volume ${signedVolume(m).toFixed(3)})`);
  }
});

test('peças simétricas (asas, propulsores, estabilizador) são espelhadas no eixo X', () => {
  for (const id of ['wings/delta', 'wings/wide', 'wings/blade', 'thrusters/maneuver', 'thrusters/boost', 'equipment/stabilizer', 'equipment/capacitor']) {
    const b = bounds(partMesh(id));
    assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-6, `${id} assimétrica`);
  }
});

test('orçamento de triângulos por nave (celular): até 25 mil, com qualquer combinação padrão', () => {
  for (const s of allShips()) {
    const parts = Object.entries(s.defaultLoadout).map(([slotId, defId]) => ({ slotId, defId }));
    const m = assembleShip(parts), t = triCount(m);
    assert.ok(t > 1500 && t <= 25000, `${s.id}: ${t} triângulos`);
    const b = bounds(m);
    assert.ok(b.max[2] - b.min[2] > 8 && b.max[2] - b.min[2] < 14, `${s.id}: comprimento ${b.max[2] - b.min[2]}`);
  }
});

test('trocar uma peça muda a malha montada; equipamento 2 vai para a barriga (invertido)', () => {
  const base = [{ slotId: 'fuselage', defId: 'fus_standard' }, { slotId: 'wings', defId: 'wing_delta' }];
  const a = assembleShip(base), b = assembleShip([base[0], { slotId: 'wings', defId: 'wing_wide' }]);
  assert.notDeepEqual(bounds(a).max, bounds(b).max);
  const up = bounds(assembleShip([{ slotId: 'equipment1', defId: 'equ_shield' }])), down = bounds(assembleShip([{ slotId: 'equipment2', defId: 'equ_shield' }]));
  assert.ok(up.min[1] > 0 && down.max[1] < 0.1);
});
