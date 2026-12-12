import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';

interface Props {
  open: boolean;
  onClose: () => void;
  osId?: string;
  partId?: string;
  compact?: boolean;
  defaultMachineId?: string;
  onAdded?: (osId: string, partId: string, operationId: string) => void;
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
  const [chooseMachine, setChooseMachine] = useState(false);
  const [error, setError] = useState('');
  const orders = state.workOrders.filter(o => o.status !== 'Cancelada' && o.status !== 'Concluída');
  const order = orders.find(o => o.id === orderId);
  useEffect(() => {
    if (!open) return;
    const targetOrder = orders.find(o => o.id === osId) || (orders.length === 1 ? orders[0] : undefined);
    const availableMachines = state.machines.filter(m => m.status !== 'Inativa' && m.status !== 'Manutenção');
    const targetMachine = availableMachines.find(m => m.id === (defaultMachineId || activeMachineId)) || (availableMachines.length === 1 ? availableMachines[0] : undefined);
    const targetOperator = state.operators.find(o => o.id === activeOperatorId && o.status === 'Ativo') || state.operators.find(o => o.status === 'Ativo');
    setOrderId(targetOrder?.id || ''); setPieceId(partId || (targetOrder?.parts.length === 1 ? targetOrder.parts[0].id : '')); setTypeId('');
    setMachineId(targetMachine?.id || ''); setChooseMachine(!targetMachine); setOperatorId(targetOperator?.id || '');
    setMinutes(''); setNotes(''); setError('');
  }, [open, osId, partId, activeMachineId, activeOperatorId, defaultMachineId]);
  useEffect(() => {
    if (open && order?.parts.length === 1 && !pieceId) setPieceId(order.parts[0].id);
  }, [open, order, pieceId]);
  const machine = state.machines.find(m => m.id === machineId);
  const selectedType = state.operationTypes.find(t => t.id === typeId);
  const compatibleMachines = state.machines.filter(m => m.status !== 'Inativa' && m.status !== 'Manutenção' && (!selectedType?.machineIds?.length || selectedType.machineIds.includes(m.id)));
  const operator = state.operators.find(o => o.id === operatorId);
  const piece = order?.parts.find(p => p.id === pieceId);
  const field = 'w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white';
  return <Modal open={open} onClose={onClose} title="Acrescentar etapa à OS" subtitle={compact ? "Escolha a operação. Máquina e colaborador são aproveitados da seleção atual." : "A etapa entra no roteiro da OS."} size="md">
    <form className="space-y-4" onSubmit={event => {
      event.preventDefault();
      const result = addProductionOperation(orderId, pieceId, { operationTypeId: typeId, machineId, operatorId, estimatedMinutes: minutes ? Number(minutes) : 0, notes });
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
      {compact ? <div><p className="text-xs font-bold text-slate-600 mb-2">Qual operação?</p><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{state.operationTypes.map(t => <button key={t.id} type="button" aria-pressed={typeId === t.id} onClick={() => { setTypeId(t.id); if (t.machineIds?.length && !t.machineIds.includes(machineId)) { setMachineId(''); setChooseMachine(true); } }} className={`min-h-12 p-3 rounded-xl border text-sm font-bold ${typeId === t.id ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 text-slate-700'}`}>{t.name}</button>)}</div></div> : <label className="block text-xs font-bold text-slate-600">Operação
        <select aria-label="Operação da nova etapa" required value={typeId} onChange={e => setTypeId(e.target.value)} className={`${field} mt-1`}><option value="">O que será feito?</option>{state.operationTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </label>
      }
      {compact ? <div className="space-y-2"><div className="flex justify-between items-center gap-2 text-sm"><span><strong>{machine?.code || 'Escolha a máquina'}</strong>{operator && <span className="text-xs text-slate-500"> · {operator.name}</span>}</span>{machine && <button type="button" onClick={() => setChooseMachine(v => !v)} className="min-h-11 px-3 text-xs font-bold text-blue-700">Trocar máquina</button>}</div>{chooseMachine && <div className="grid grid-cols-2 gap-2">{compatibleMachines.map(m => <button type="button" key={m.id} onClick={() => { setMachineId(m.id); setChooseMachine(false); }} aria-pressed={machineId === m.id} className={`min-h-12 p-3 border rounded-xl text-sm font-bold ${machineId === m.id ? 'bg-blue-50 border-blue-500' : 'border-slate-200'}`}>{m.code}</button>)}</div>}</div> : <>
      <label className="block text-xs font-bold text-slate-600">Máquina
        <select aria-label="Máquina da nova etapa" required value={machineId} onChange={e => setMachineId(e.target.value)} className={`${field} mt-1`}><option value="">Selecione a máquina</option>{compatibleMachines.map(m => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}</select>
      </label>
      <label className="block text-xs font-bold text-slate-600">Colaborador
        <select aria-label="Colaborador da nova etapa" required value={operatorId} onChange={e => setOperatorId(e.target.value)} className={`${field} mt-1`}><option value="">Selecione o colaborador</option>{state.operators.filter(o => o.status === 'Ativo').map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
      </label>
      </>}
      <details className="border-t border-slate-100 pt-3"><summary className="text-xs font-bold text-slate-500 cursor-pointer">Detalhes opcionais</summary><div className="space-y-3 mt-3">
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
