import type { AppState } from '../types';

export function operatorQueue(state: AppState, machineId: string, operatorId: string, mine: boolean) {
  const order = { 'Em execução': 0, 'Pausada': 1, 'Pendente': 2, 'Concluída': 3 };
  return state.workOrders.filter(os => os.status !== 'Cancelada' && os.status !== 'Concluída').flatMap(os => os.parts.flatMap(part => part.operations
    .filter(op => op.status !== 'Concluída' && (!machineId || !op.machineId || op.machineId === machineId) && (!mine || !op.operatorId || op.operatorId === operatorId))
    .map(operation => ({ os, part, operation })))).sort((a,b) => order[a.operation.status]-order[b.operation.status] || a.os.dueDate.localeCompare(b.os.dueDate) || a.operation.sequence-b.operation.sequence);
}

export function nextPendingOperation(operations: { id: string; sequence: number; status: string }[], currentId: string) {
  return operations.filter(op => op.id !== currentId && op.status !== 'Concluída').sort((a,b) => a.sequence-b.sequence)[0];
}
