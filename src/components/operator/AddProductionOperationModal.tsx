import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import type { Machine, OperationType } from '../../types';

interface Props {
  open: boolean;
  onClose: () => void;
  osId?: string;
  partId?: string;
  compact?: boolean;
  defaultMachineId?: string;
  onAdded?: (osId: string, partId: string, operationId: string) => void;
}

function normalizeText(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function inferOperationTypeId(machine: Machine | undefined, operationTypes: OperationType[]): string {
  if (!operationTypes.length) return '';
  if (!machine) return operationTypes[0].id;

  // 1. Vínculo explícito machineIds no tipo de operação
  const linked = operationTypes.find(t => t.machineIds?.includes(machine.id));
  if (linked) return linked.id;

  // 2. Correspondência por nome ou tipo da máquina (ex: Torno -> Torneamento, Fresa -> Fresamento)
  const machineText = normalizeText(`${machine.name} ${machine.type || ''} ${machine.code}`);
  const byExact = operationTypes.find(t => {
    const opNorm = normalizeText(t.name);
    if (!opNorm) return false;
    return machineText.includes(opNorm) || opNorm.includes(normalizeText(machine.type));
  });
  if (byExact) return byExact.id;

  const stemPairs: [string, string][] = [
    ['torn', 'torn'],
    ['fres', 'fres'],
    ['retif', 'retif'],
    ['eros', 'eros'],
    ['cnc', 'cnc'],
    ['centro', 'usin'],
    ['furad', 'fur'],
    ['sold', 'sold'],
    ['serr', 'cort'],
    ['polim', 'polim'],
    ['acab', 'acab'],
  ];
  for (const [mStem, opStem] of stemPairs) {
    if (machineText.includes(mStem)) {
      const matched = operationTypes.find(t => normalizeText(t.name).includes(opStem));
      if (matched) return matched.id;
    }
  }

  return operationTypes[0].id;
}

export const AddProductionOperationModal: React.FC<Props> = ({ open, onClose, osId, partId, onAdded, compact = false, defaultMachineId }) => {
  const { state, activeMachineId, activeOperatorId, addProductionOperation } = useApp();
  const [orderId, setOrderId] = useState('');
  const [pieceId, setPieceId] = useState('');
  const [typeId, setTypeId] = useState('');
  const [machineId, setMachineId] = useState('');
  const [operatorId, setOperatorId] = useState('');
  const [minutes, setMinutes] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const orders = state.workOrders.filter(o => o.status !== 'Cancelada' && o.status !== 'Concluída');
  const order = orders.find(o => o.id === orderId);
  const availableMachines = state.machines.filter(m => m.status !== 'Inativa' && m.status !== 'Manutenção');

  useEffect(() => {
    if (!open) return;
    const targetOrder = orders.find(o => o.id === osId) || (orders.length === 1 ? orders[0] : undefined);
    const targetMachine = availableMachines.find(m => m.id === (defaultMachineId || activeMachineId)) || (availableMachines.length === 1 ? availableMachines[0] : undefined);
    const targetOperator = state.operators.find(o => o.id === activeOperatorId && o.status === 'Ativo') || state.operators.find(o => o.status === 'Ativo');
    setOrderId(targetOrder?.id || '');
    setPieceId(partId || (targetOrder?.parts.length === 1 ? targetOrder.parts[0].id : ''));
    setMachineId(targetMachine?.id || '');
    setTypeId(inferOperationTypeId(targetMachine, state.operationTypes));
    setOperatorId(targetOperator?.id || '');
    setMinutes('');
    setNotes('');
    setError('');
  }, [open, osId, partId, activeMachineId, activeOperatorId, defaultMachineId]);

  useEffect(() => {
    if (open && order?.parts.length === 1 && !pieceId) setPieceId(order.parts[0].id);
  }, [open, order, pieceId]);

  const handleSelectMachine = (nextMachineId: string) => {
    setMachineId(nextMachineId);
    const nextMachine = state.machines.find(m => m.id === nextMachineId);
    setTypeId(inferOperationTypeId(nextMachine, state.operationTypes));
  };

  const machine = state.machines.find(m => m.id === machineId);
  const selectedType = state.operationTypes.find(t => t.id === typeId);
  const operator = state.operators.find(o => o.id === operatorId);
  const piece = order?.parts.find(p => p.id === pieceId);
  const field = 'w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white';

  return <Modal open={open} onClose={onClose} title="Acrescentar etapa à OS" subtitle={compact ? "Selecione a máquina. A operação é definida automaticamente." : "A etapa entra no roteiro da OS."} size="md">
    <form className="space-y-4" onSubmit={event => {
      event.preventDefault();
      const resolvedTypeId = typeId || inferOperationTypeId(machine, state.operationTypes);
      const result = addProductionOperation(orderId, pieceId, { operationTypeId: resolvedTypeId, machineId, operatorId, estimatedMinutes: minutes ? Number(minutes) : 0, notes });
      if (!result.ok || !result.operationId) { setError(result.message); return; }
      onAdded?.(orderId, pieceId, result.operationId); onClose();
    }}>
      {compact && osId && partId ? <p className="p-3 bg-blue-50 rounded-xl text-xs text-blue-950"><strong>{order?.number} · {piece?.code}</strong><span className="block mt-1">{piece?.name}</span></p> : <>
      <label className="block text-xs font-bold text-slate-600">Ordem de serviço
        <select aria-label="Ordem de serviço da nova etapa" required disabled={Boolean(osId)} value={orderId} onChange={e => { setOrderId(e.target.value); setPieceId(''); }} className={`${field} mt-1`}><option value="">Selecione a OS</option>{orders.map(o => <option key={o.id} value={o.id}>{o.number} · {o.toolName}</option>)}</select>
      </label>
      <label className="block text-xs font-bold text-slate-600">Peça
        <select aria-label="Peça da nova etapa" required disabled={Boolean(partId)} value={pieceId} onChange={e => setPieceId(e.target.value)} className={`${field} mt-1`}><option value="">Selecione a peça</option>{order?.parts.map(p => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select>
      </label>
      </>}

      {compact ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-600">Qual máquina?</p>
            {operator && <span className="text-xs text-slate-500">Operador: <strong className="text-slate-700">{operator.name}</strong></span>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
            {availableMachines.map(m => (
              <button
                type="button"
                key={m.id}
                onClick={() => handleSelectMachine(m.id)}
                aria-pressed={machineId === m.id}
                className={`min-h-12 p-3 border rounded-xl text-left transition ${machineId === m.id ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'bg-white border-slate-200 text-slate-800 hover:border-blue-400'}`}
              >
                <span className="block text-sm font-extrabold leading-tight truncate">{m.name}</span>
                <span className={`block text-[11px] mt-0.5 font-mono ${machineId === m.id ? 'text-blue-100' : 'text-slate-500'}`}>{m.code}{m.type ? ` · ${m.type}` : ''}</span>
              </button>
            ))}
          </div>
          {machine && selectedType && (
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              Operação automática: <strong className="text-slate-900">{selectedType.name}</strong>
            </p>
          )}
        </div>
      ) : <>
        <label className="block text-xs font-bold text-slate-600">Máquina
          <select aria-label="Máquina da nova etapa" required value={machineId} onChange={e => handleSelectMachine(e.target.value)} className={`${field} mt-1`}><option value="">Selecione a máquina</option>{availableMachines.map(m => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}</select>
        </label>
        <label className="block text-xs font-bold text-slate-600">Colaborador
          <select aria-label="Colaborador da nova etapa" required value={operatorId} onChange={e => setOperatorId(e.target.value)} className={`${field} mt-1`}><option value="">Selecione o colaborador</option>{state.operators.filter(o => o.status === 'Ativo').map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
        </label>
      </>}

      <details className="border-t border-slate-100 pt-3"><summary className="text-xs font-bold text-slate-500 cursor-pointer">Detalhes opcionais</summary><div className="space-y-3 mt-3">
      <label className="block text-xs font-bold text-slate-600">Operação (automática pela máquina)
        <select aria-label="Operação da nova etapa" value={typeId} onChange={e => setTypeId(e.target.value)} className={`${field} mt-1`}>{state.operationTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </label>
      <label className="block text-xs font-bold text-slate-600">Tempo previsto em minutos (opcional)
        <input aria-label="Tempo previsto da nova etapa" type="number" min="0" step="1" value={minutes} onChange={e => setMinutes(e.target.value)} placeholder="Sem estimativa" className={`${field} mt-1`} />
      </label>
      <label className="block text-xs font-bold text-slate-600">Instruções / motivo da etapa
        <textarea aria-label="Instruções da nova etapa" value={notes} onChange={e => setNotes(e.target.value)} rows={2} className={`${field} mt-1`} placeholder="Ex.: ajuste identificado na montagem; acabamento adicional..." />
      </label>
      </div></details>
      <p className="text-xs text-slate-500">O cronômetro só começa quando você tocar em Iniciar.</p>
      {error && <p role="alert" className="text-xs text-red-700 bg-red-50 rounded-xl p-3">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="min-h-12 px-4 py-3 text-sm rounded-xl border">Cancelar</button><button type="submit" className="min-h-12 px-4 py-3 text-sm font-bold rounded-xl bg-blue-600 text-white">{compact && onAdded ? 'Salvar e abrir operação' : 'Salvar etapa no roteiro'}</button></div>
    </form>
  </Modal>;
};
