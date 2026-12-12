import test from 'node:test';
import assert from 'node:assert/strict';
import { groupProduction, summarizeProduction } from '../src/utils/production.ts';

const row = (overrides = {}) => ({
  log: { id: 'log1', osId: 'os1', partId: 'p1', operationId: 'op1', machineId: 'm1', operatorId: 'u1', status: 'Finalizada', pauseIntervals: [] },
  part: { quantity: 4 }, machine: { code: 'CNC-01', sector: 'CNC' },
  operator: { name: 'Ana' }, metrics: { productiveMs: 3600000, pauseMs: 900000 },
  dateStr: '2026-12-09', ...overrides,
});

test('conta cada etapa e seu lote uma vez, preservando todas as horas', () => {
  const result = summarizeProduction([row(), row()]);
  assert.equal(result.completed, 1);
  assert.equal(result.plannedUnits, 4);
  assert.equal(result.productiveMs, 7200000);
  assert.equal(result.efficiency, 80);
});

test('operações em execução não viram quantidade concluída', () => {
  const original = row();
  const result = summarizeProduction([row({ log: { ...original.log, status: 'Em execução' } })]);
  assert.equal(result.completed, 0);
  assert.equal(result.plannedUnits, 0);
  assert.equal(result.running, 1);
});

test('chaves de OS e peça distinguem operações com o mesmo identificador', () => {
  const original = row();
  assert.equal(summarizeProduction([original, row({ log: { ...original.log, osId: 'os2' } })]).completed, 2);
});

test('vínculos ausentes permanecem nos grupos e nos totais', () => {
  const rows = [row(), row({ machine: undefined, operator: undefined, part: undefined, log: { ...row().log, machineId: 'antiga', operatorId: 'antigo', operationId: 'op2' } })];
  for (const dimension of ['machine', 'operator', 'sector']) {
    const groups = groupProduction(rows, dimension);
    assert.equal(groups.reduce((sum, group) => sum + group.productiveMs, 0), summarizeProduction(rows).productiveMs);
    assert.equal(groups.length, 2);
  }
  assert.equal(groupProduction(rows, 'sector').some(g => g.name === 'Sem setor'), true);
});

test('recorte vazio tem totais zero e aproveitamento indefinido', () => {
  const summary = summarizeProduction([]);
  assert.equal(summary.efficiency, null);
  assert.equal(summary.completed, 0);
  assert.equal(summary.productiveMs, 0);
  assert.deepEqual(groupProduction([], 'machine'), []);
});
