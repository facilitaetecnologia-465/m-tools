import type { AppState, Operation, WorkOrder } from '../types';

export function recalculateWorkOrderStatuses(os: WorkOrder): WorkOrder {
  if (os.status === 'Cancelada') return os;
  const parts = os.parts.map(part => {
    if (part.operations.length === 0) {
      return { ...part, status: part.status === 'Concluída' ? 'Concluída' as const : part.status };
    }
    const allOpsDone = part.operations.every(op => op.status === 'Concluída');
    const anyStarted = part.operations.some(op => op.status !== 'Pendente');
    if (os.routingOpen) {
      // Com "não fechar a OP" (roteiro aberto) ativado, concluir as etapas atuais
      // não deve finalizar a peça automaticamente — apenas se ela já foi finalizada manualmente.
      if (part.status === 'Concluída' && allOpsDone) {
        return { ...part, status: 'Concluída' as const };
      }
      return { ...part, status: anyStarted ? 'Em produção' as const : 'Pendente' as const };
    }
    return { ...part, status: allOpsDone ? 'Concluída' as const : anyStarted ? 'Em produção' as const : 'Pendente' as const };
  });
  const operations = parts.flatMap(p => p.operations);
  const allDone = parts.length > 0 && parts.every(p => p.status === 'Concluída');
  const anyProgress = parts.some(p => p.status !== 'Pendente') || operations.some(op => op.status !== 'Pendente');
  let status = os.status;
  if (allDone && !os.routingOpen) status = 'Concluída';
  else if (operations.some(op => op.status === 'Em execução') || (anyProgress && (status === 'Aberta' || status === 'Concluída'))) status = 'Em produção';
  return { ...os, parts, status };
}

export type NewProductionOperation = Pick<Operation, 'operationTypeId' | 'machineId' | 'operatorId' | 'estimatedMinutes' | 'notes'>;

export function productionQrRoute(text: string, orders: WorkOrder[]): string | null {
  try {
    const url = new URL(text, 'http://local');
    const segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (segments[0] !== 'colaborador') return null;
    const os = orders.find(o => o.id === segments[2]);
    if (!os) return null;
    const part = os.parts.find(p => p.id === segments[3]);
    if (segments[1] === 'ordens' && segments.length <= 4 && (!segments[3] || part)) return `/colaborador/ordens/${encodeURIComponent(os.id)}${part ? `/${encodeURIComponent(part.id)}` : ''}`;
    if (segments[1] === 'executar' && segments.length === 5 && part?.operations.some(op => op.id === segments[4])) return `/colaborador/executar/${encodeURIComponent(os.id)}/${encodeURIComponent(part.id)}/${encodeURIComponent(segments[4])}`;
  } catch { /* Texto não corresponde a uma ficha de produção válida. */ }
  return null;
}

export function appendProductionOperation(state: AppState, osId: string, partId: string, input: NewProductionOperation, id: string, now: string) {
  const os = state.workOrders.find(o => o.id === osId);
  const part = os?.parts.find(p => p.id === partId);
  if (!os || !part) throw new Error('OS ou peça não encontrada.');
  if (os.status === 'Cancelada' || os.status === 'Concluída') throw new Error('Reabra a OS na administração antes de acrescentar etapas.');
  if (!state.operationTypes.some(t => t.id === input.operationTypeId)) throw new Error('Selecione o tipo de operação.');
  const machine = state.machines.find(m => m.id === input.machineId);
  if (!machine || machine.status === 'Inativa' || machine.status === 'Manutenção') throw new Error('Selecione uma máquina disponível para produção.');
  if (!state.operators.some(o => o.id === input.operatorId && o.status === 'Ativo')) throw new Error('Selecione um colaborador ativo.');
  if (!Number.isFinite(input.estimatedMinutes) || input.estimatedMinutes < 0) throw new Error('O tempo previsto deve ser zero ou positivo.');
  const operation: Operation = {
    ...input, notes: input.notes?.trim() || undefined, id,
    sequence: Math.max(0, ...part.operations.map(op => op.sequence)) + 1,
    status: 'Pendente', source: 'shopfloor', createdAt: now, createdByOperatorId: input.operatorId,
  };
  const updated = recalculateWorkOrderStatuses({ ...os, routingOpen: true, parts: os.parts.map(p => p.id === partId ? { ...p, operations: [...p.operations, operation] } : p) });
  return { operation, updated };
}
