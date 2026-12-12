import React from 'react';
import { useNavigate } from 'react-router-dom';
import { WorkOrder } from '../../types';
import { useApp } from '../../context/AppContext';
import { Modal } from '../ui/Modal';
import { OperationStatusBadge } from '../ui/Badges';

export const OperatorFlowModal: React.FC<{ open: boolean; onClose: () => void; os: WorkOrder; partId?: string; operationId?: string }> = ({ open, onClose, os, partId, operationId }) => {
  const { state } = useApp();
  const navigate = useNavigate();
  return <Modal open={open} onClose={onClose} title={`Fluxo · ${os.number}`} subtitle={os.toolName} size="lg">
    <div className="space-y-3">{os.parts.map(part => <details key={part.id} open={part.id === partId || os.parts.length === 1} className="rounded-xl border border-slate-200 bg-white">
      <summary className="cursor-pointer p-4 text-sm font-bold text-slate-800">{part.code} · {part.name}<span className="ml-2 text-xs font-normal text-slate-500">{part.operations.filter(o => o.status === 'Concluída').length}/{part.operations.length} etapas</span></summary>
      <div className="px-3 pb-3 space-y-2">{part.operations.slice().sort((a,b) => a.sequence-b.sequence).map(op => <button type="button" key={op.id} onClick={() => { onClose(); navigate(`/colaborador/executar/${os.id}/${part.id}/${op.id}`); }} aria-current={op.id === operationId ? 'step' : undefined} className={`w-full min-h-14 p-3 rounded-xl border flex items-center justify-between gap-3 text-left ${op.id === operationId ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}><span className="text-sm font-bold">{op.sequence}. {state.operationTypes.find(t => t.id === op.operationTypeId)?.name || 'Operação'}<span className="block text-xs font-normal text-slate-500 mt-1">{state.machines.find(m => m.id === op.machineId)?.code || 'Máquina a definir'}{op.id === operationId ? ' · Atual' : ''}</span></span><OperationStatusBadge status={op.status} /></button>)}
        <button type="button" onClick={() => { onClose(); navigate(`/colaborador/ordens/${os.id}/${part.id}`); }} className="w-full min-h-12 rounded-xl bg-slate-100 text-xs font-bold text-blue-800">{part.operations.length ? 'Abrir peça / acrescentar etapa' : 'Definir primeira etapa'}</button>
      </div>
    </details>)}</div>
  </Modal>;
};
