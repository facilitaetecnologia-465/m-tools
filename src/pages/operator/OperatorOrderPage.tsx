import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, FileText, Layers, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AddProductionOperationModal } from '../../components/operator/AddProductionOperationModal';
import { OperatorFlowModal } from '../../components/operator/OperatorFlowModal';
import { OSPrintModal } from '../../components/print/OSPrintModal';
import { DrawingViewerModal } from '../../components/drawings/DrawingViewerModal';
import { Modal } from '../../components/ui/Modal';
import { OperationStatusBadge, PriorityBadge } from '../../components/ui/Badges';
import { formatDate } from '../../utils/format';

export const OperatorOrderPage: React.FC = () => {
  const { osId, partId } = useParams();
  const navigate = useNavigate();
  const { state, finishPart } = useApp();
  const [adding,setAdding] = useState(false);
  const [showDrawing,setShowDrawing] = useState(false);
  const [printing,setPrinting] = useState(false);
  const [flow,setFlow] = useState(false);
  const [info,setInfo] = useState(false);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const os = state.workOrders.find(o=>o.id===osId);
  const part = os?.parts.find(p=>p.id===partId) || (!partId && os?.parts.length===1 ? os.parts[0] : undefined);
  if (!os || (partId && !part)) return <div className="p-6 bg-white rounded-xl">OS ou peça não encontrada. <Link to="/colaborador" className="text-blue-700">Voltar à produção</Link></div>;
  const touch = 'min-h-12 px-4 py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2';
  const canAdd = os.status!=='Cancelada'&&os.status!=='Concluída';
  return <div className="max-w-5xl mx-auto space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><Link to="/colaborador" className={`${touch} border border-slate-200 bg-white text-slate-700`}>← Produção</Link><div className="flex flex-wrap gap-2"><button onClick={()=>setFlow(true)} className={`${touch} bg-white border border-slate-200`}><Layers className="w-4 h-4" />Ver fluxo</button><button onClick={()=>setInfo(true)} className={`${touch} bg-white border border-slate-200`}>Mais opções</button></div></div>
    <header className={`p-4 bg-white rounded-2xl border ${os.priority === 'Urgente' ? 'border-rose-300 ring-1 ring-rose-100' : 'border-slate-200'}`}><div className="flex items-center gap-2 flex-wrap"><p className="text-xs font-bold text-blue-800">{os.number}{part ? ` · ${part.code} · Qtd. ${part.quantity}` : ''}</p><PriorityBadge priority={os.priority} /></div><h1 className="text-xl font-extrabold text-slate-900 mt-2">{part?.name || os.toolName}</h1>{part && <p className="text-xs text-slate-500 mt-1">{os.toolName}</p>}<p className="text-xs font-semibold text-slate-500 mt-3">Prazo de entrega: <span className="text-slate-900">{formatDate(os.dueDate)}</span></p></header>
    {!part ? <section className="space-y-3"><h2 className="text-sm font-bold text-slate-600">Escolha a peça</h2><div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{os.parts.map(p=><Link key={p.id} to={`/colaborador/ordens/${os.id}/${p.id}`} className="p-4 bg-white border border-slate-200 rounded-2xl hover:border-blue-400"><p className="text-xs text-blue-700 font-bold">{p.code} · Qtd. {p.quantity}</p><h3 className="text-base font-extrabold mt-2">{p.name}</h3><p className="text-xs text-slate-500 mt-2">{p.operations.length ? `${p.operations.filter(op=>op.status==='Concluída').length}/${p.operations.length} etapas concluídas` : 'Sem etapas definidas'} <span className="float-right text-blue-700 font-bold">Abrir →</span></p></Link>)}</div></section> : <>
      <div className="flex flex-wrap gap-2"><button disabled={!part.drawing} onClick={()=>setShowDrawing(true)} className={`${touch} bg-blue-600 text-white disabled:bg-slate-200 disabled:text-slate-500`}><FileText className="w-4 h-4" />{part.drawing ? 'Ver desenho' : 'Sem desenho'}</button>{canAdd && (os.routingOpen || part.status !== 'Concluída') && <button onClick={()=>setAdding(true)} className={`${touch} bg-white border border-slate-200 text-blue-800`}><Plus className="w-4 h-4" />Nova etapa</button>}{canAdd && part.status !== 'Concluída' && <button onClick={()=>setConfirmFinishOpen(true)} className={`${touch} bg-emerald-600 hover:bg-emerald-700 text-white`}><CheckCircle2 className="w-4 h-4" />Finalizar peça</button>}{part.status === 'Concluída' && <span className={`${touch} bg-emerald-50 text-emerald-700 border border-emerald-200`}><CheckCircle2 className="w-4 h-4" />Peça concluída</span>}{os.parts.length>1 && <Link to={`/colaborador/ordens/${os.id}`} className={`${touch} text-slate-500`}>Trocar peça</Link>}</div>
      {part.description && <details className="bg-white border border-slate-200 rounded-xl p-3"><summary className="cursor-pointer text-xs font-bold text-slate-600">Características e instruções da peça</summary><p className="text-sm whitespace-pre-wrap text-slate-700 mt-3">{part.description}</p></details>}
      <div className="space-y-2">{part.operations.slice().sort((a,b)=>a.sequence-b.sequence).map(op=><Link key={op.id} to={`/colaborador/executar/${os.id}/${part.id}/${op.id}`} className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-white hover:border-blue-400"><div><h2 className="text-base font-extrabold">{op.sequence}. {state.operationTypes.find(t=>t.id===op.operationTypeId)?.name || 'Operação'}</h2><p className="text-xs text-slate-500 mt-1">{state.machines.find(m=>m.id===op.machineId)?.code || 'Máquina a definir'}</p></div><div className="flex flex-col items-end gap-2"><OperationStatusBadge status={op.status} /><span className="text-sm font-bold text-blue-700">Abrir →</span></div></Link>)}{!part.operations.length && <p className="p-6 text-sm text-slate-500 bg-white rounded-xl border border-dashed">Esta peça ainda não tem etapas. Toque em Nova etapa para começar.</p>}</div>
    </>}
    <OperatorFlowModal open={flow} onClose={()=>setFlow(false)} os={os} partId={part?.id} />
    <Modal open={confirmFinishOpen} onClose={()=>setConfirmFinishOpen(false)} title="Confirmar finalização da peça" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Deseja finalizar a peça <strong className="text-slate-900">{part?.code} · {part?.name}</strong> e concluir todas as etapas pendentes dela?
        </p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmFinishOpen(false)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              if (part) {
                finishPart(os.id, part.id);
              }
              setConfirmFinishOpen(false);
            }}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            Sim, finalizar peça
          </button>
        </div>
      </div>
    </Modal>
    <Modal open={info} onClose={()=>setInfo(false)} title={`Opções · ${os.number}`}><div className="space-y-4"><button onClick={()=>{setInfo(false);setPrinting(true);}} className={`${touch} w-full border border-slate-200`}>{part ? 'Imprimir peça / etapas' : 'Imprimir OS / PDF'}</button>{os.routingOpen && <p className="text-xs text-amber-700">Roteiro em definição.</p>}{os.description && <p className="text-sm whitespace-pre-wrap">{os.description}</p>}{os.notes && <p className="text-sm whitespace-pre-wrap">{os.notes}</p>}</div></Modal>
    <AddProductionOperationModal compact open={adding} osId={os.id} partId={part?.id} onClose={()=>setAdding(false)} onAdded={(orderId,pieceId,operationId)=>navigate(`/colaborador/executar/${orderId}/${pieceId}/${operationId}`)} />
    <DrawingViewerModal attachment={showDrawing ? part?.drawing || null : null} onClose={()=>setShowDrawing(false)} />
    <OSPrintModal os={printing ? os : null} initialPartId={part?.id} onClose={()=>setPrinting(false)} />
  </div>;
};
