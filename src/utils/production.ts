import type { Machine, Operation, Part, TimeLog } from '../types';

export interface ProductionRow {
  log: TimeLog;
  part?: Part;
  op?: Operation;
  machine?: Machine;
  operator?: { name: string };
  metrics: { productiveMs: number; pauseMs: number };
  dateStr: string;
}

export function summarizeProduction(rows: ProductionRow[]) {
  const operations = new Map<string, ProductionRow>();
  const completed = new Map<string, ProductionRow>();
  rows.forEach(row => {
    const key = `${row.log.osId}/${row.log.partId}/${row.log.operationId}`;
    operations.set(key, row);
    if (row.log.status === 'Finalizada') completed.set(key, row);
  });
  const productiveMs = rows.reduce((sum, r) => sum + r.metrics.productiveMs, 0);
  const pauseMs = rows.reduce((sum, r) => sum + r.metrics.pauseMs, 0);
  return {
    productiveMs, pauseMs,
    efficiency: productiveMs + pauseMs > 0 ? productiveMs / (productiveMs + pauseMs) * 100 : null,
    operations: operations.size,
    completed: completed.size,
    // Quantidade do lote por etapa, nunca quantidade real ou peças acabadas.
    plannedUnits: [...completed.values()].reduce((sum, r) => sum + (r.part?.quantity ?? 0), 0),
    running: rows.filter(r => r.log.status === 'Em execução').length,
    paused: rows.filter(r => r.log.status === 'Pausada').length,
    orders: new Set(rows.map(r => r.log.osId)).size,
  };
}

export function groupProduction(rows: ProductionRow[], dimension: 'machine' | 'operator' | 'sector') {
  const groups = new Map<string, { name: string; rows: ProductionRow[] }>();
  rows.forEach(row => {
    const id = dimension === 'machine' ? row.log.machineId : dimension === 'operator' ? row.log.operatorId : row.machine?.sector || 'Sem setor';
    const name = dimension === 'machine' ? row.machine?.code || `Máquina não cadastrada (${id})`
      : dimension === 'operator' ? row.operator?.name || `Colaborador não cadastrado (${id})` : id;
    if (!groups.has(id)) groups.set(id, { name, rows: [] });
    groups.get(id)!.rows.push(row);
  });
  return [...groups].map(([id, group]) => ({ id, name: group.name, ...summarizeProduction(group.rows) }))
    .sort((a, b) => b.productiveMs - a.productiveMs || a.name.localeCompare(b.name));
}
