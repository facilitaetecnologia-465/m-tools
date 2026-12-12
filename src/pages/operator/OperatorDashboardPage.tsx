import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Cpu, Plus, QrCode, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { operatorQueue } from '../../utils/operatorView';
import { productionQrRoute } from '../../utils/workOrderRouting';
import { OperationStatusBadge, PriorityBadge } from '../../components/ui/Badges';
import { formatDate } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { QRScannerModal } from '../../components/operator/QRScannerModal';
import { AddProductionOperationModal } from '../../components/operator/AddProductionOperationModal';

export const OperatorDashboardPage: React.FC = () => {
  const { state, activeMachineId, setActiveMachineId, activeOperatorId, addToast } = useApp();
  const navigate = useNavigate();
  const [params,setParams] = useSearchParams();
  const [view,setView] = useState<'operations'|'orders'>('operations');
  const [mine,setMine] = useState(false);
  const [search,setSearch] = useState('');
  const [searchOpen,setSearchOpen] = useState(false);
  const [machineOpen,setMachineOpen] = useState(false);
  const [scannerOpen,setScannerOpen] = useState(false);
  const [adding,setAdding] = useState(false);
  const machine = state.machines.find(m => m.id === activeMachineId);
  const activeLog = state.timeLogs.find(t => t.operatorId === activeOperatorId && t.status !== 'Finalizada');
  const activeOrder = state.workOrders.find(o => o.id === activeLog?.osId);
  const queue = useMemo(() => operatorQueue(state,machine?.id || '',activeOperatorId,mine), [state,machine?.id,activeOperatorId,mine]);
  const q = search.trim().toLocaleLowerCase('pt-BR');
  const filtered = queue.filter(row => row.operation.id !== activeLog?.operationId && (!q || `${row.os.number} ${row.os.toolName} ${row.part.name} ${state.operationTypes.find(t => t.id === row.operation.operationTypeId)?.name || ''}`.toLocaleLowerCase('pt-BR').includes(q)));
  const orders = state.workOrders.filter(o => o.status !== 'Concluída' && o.status !== 'Cancelada' && (!q || `${o.number} ${o.toolName} ${o.parts.map(p=>p.name).join(' ')}`.toLocaleLowerCase('pt-BR').includes(q))).sort((a,b) => ({ Urgente: 0, Alta: 1, Normal: 2, Baixa: 3 }[a.priority] - ({ Urgente: 0, Alta: 1, Normal: 2, Baixa: 3 }[b.priority]) || a.dueDate.localeCompare(b.dueDate)));

  useEffect(() => {
    const id = params.get('maquina');
    if (!id) return;
    const found = state.machines.find(m => m.id === id || m.code.toLowerCase() === id.toLowerCase());
    if (found && found.status !== 'Inativa' && found.status !== 'Manutenção') { setActiveMachineId(found.id); setView('operations'); }
    else addToast({type:'warning',title:'Máquina indisponível ou não encontrada.'});
    const next = new URLSearchParams(params); next.delete('maquina'); setParams(next,{replace:true});
  }, [params,state.machines,setActiveMachineId,setParams,addToast]);

  const onScan = (text: string) => {
    const route = productionQrRoute(text,state.workOrders);
    if (route) { navigate(route); return; }
    let id = text.trim();
    try { id = new URL(id).searchParams.get('maquina') || id; } catch { /* Código direto. */ }
    const found = state.machines.find(m => m.id.toLowerCase() === id.toLowerCase() || m.code.toLowerCase() === id.toLowerCase());
    if (!found || found.status === 'Inativa' || found.status === 'Manutenção') { addToast({type:'warning',title:'QR não corresponde a uma máquina disponível ou a uma OS válida.'}); return; }
    setActiveMachineId(found.id); setView('operations');
  };
  const touch = 'min-h-12 rounded-xl px-4 py-3 text-sm font-bold inline-flex items-center justify-center gap-2';
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-extrabold text-slate-900">Produção</h1>
      <div className="flex flex-wrap gap-2"><button onClick={() => setScannerOpen(true)} className={`${touch} bg-white border border-slate-200 text-slate-700`}><QrCode className="w-4 h-4" />Ler QR</button><button onClick={() => setAdding(true)} className={`${touch} bg-blue-600 text-white`}><Plus className="w-4 h-4" />Nova etapa</button></div>
    </div>
    {activeLog && <Link to={`/colaborador/executar/${activeLog.osId}/${activeLog.partId}/${activeLog.operationId}`} className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#0b192c] text-white"><div><strong className="text-sm">{activeLog.status === 'Pausada' ? 'Sua operação está pausada' : 'Sua operação está em andamento'}</strong><p className="text-xs text-slate-300 mt-1">{activeOrder?.number} · {activeOrder?.parts.find(p=>p.id===activeLog.partId)?.name}</p></div><span className="text-sm font-bold flex gap-2 items-center">Abrir<ArrowRight className="w-4 h-4" /></span></Link>}
    <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 p-2">
      <div className="flex gap-1" role="group" aria-label="O que visualizar">{([['operations','Operações'],['orders','Ordens / peças']] as const).map(([key,label]) => <button key={key} onClick={()=>setView(key)} aria-pressed={view===key} className={`${touch} ${view===key ? 'bg-[#0b192c] text-white' : 'text-slate-600'}`}>{label}</button>)}</div>
      <div className="flex flex-wrap gap-1">{view === 'operations' && <><button onClick={()=>setMachineOpen(true)} className={`${touch} bg-slate-50 text-slate-700`}><Cpu className="w-4 h-4" />{machine?.code || 'Todas as máquinas'}</button><button onClick={()=>setMine(v=>!v)} aria-pressed={mine} className={`${touch} ${mine ? 'bg-blue-50 text-blue-700' : 'text-slate-500'}`}>Só minhas</button></>}<button onClick={()=>{setSearchOpen(v=>!v);setSearch('');}} aria-label="Buscar OS ou peça" aria-expanded={searchOpen} className={`${touch} text-slate-500`}><Search className="w-4 h-4" /></button></div>
    </div>
    {searchOpen && <input autoFocus aria-label="Buscar OS ou peça" placeholder="OS, peça ou operação" value={search} onChange={e=>setSearch(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 text-sm" />}
    {view === 'operations' ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{filtered.map(({os,part,operation:op}) => <Link key={`${os.id}/${part.id}/${op.id}`} to={`/colaborador/executar/${os.id}/${part.id}/${op.id}`} className={`bg-white rounded-2xl border p-4 hover:border-blue-400 transition flex items-center justify-between gap-3 ${os.priority === 'Urgente' ? 'border-rose-300 ring-1 ring-rose-100' : os.priority === 'Alta' ? 'border-orange-200' : 'border-slate-200'}`}><div className="min-w-0"><div className="flex items-center gap-2 flex-wrap"><p className="text-xs text-slate-500">{os.number} · {part.code} · {state.machines.find(m=>m.id===op.machineId)?.code || 'Máquina a definir'}</p><PriorityBadge priority={os.priority} /></div><h2 className="text-base font-extrabold text-slate-900 mt-1">{state.operationTypes.find(t=>t.id===op.operationTypeId)?.name || 'Operação'}</h2><p className="text-sm text-slate-600 mt-1">{part.name}</p><p className="text-xs font-semibold text-slate-500 mt-2">Entrega da OS: <span className="text-slate-800">{formatDate(os.dueDate)}</span></p></div><div className="flex flex-col items-end gap-3 shrink-0"><OperationStatusBadge status={op.status} /><span className="text-sm font-bold text-blue-700">Abrir →</span></div></Link>)}{!filtered.length && <div className="lg:col-span-2 rounded-2xl border border-dashed border-slate-300 p-8 text-center"><p className="text-sm text-slate-500">Nenhuma outra operação neste filtro.</p><button onClick={()=>setView('orders')} className={`${touch} text-blue-700 mt-2`}>Abrir ordens / peças</button></div>}</div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{orders.map(os=><Link key={os.id} to={`/colaborador/ordens/${os.id}`} className={`bg-white rounded-2xl border p-4 hover:border-blue-400 ${os.priority === 'Urgente' ? 'border-rose-300 ring-1 ring-rose-100' : os.priority === 'Alta' ? 'border-orange-200' : 'border-slate-200'}`}><div className="flex items-center justify-between gap-2"><p className="text-xs font-bold text-blue-800">{os.number}</p><PriorityBadge priority={os.priority} /></div><h2 className="text-base font-extrabold text-slate-900 mt-2">{os.toolName}</h2><p className="text-xs text-slate-500 mt-2">{os.parts.length} peças{os.parts.some(p=>!p.operations.length) ? ' · há peças sem roteiro' : ''}</p><p className="text-xs font-semibold text-slate-500 mt-2">Entrega: <span className="text-slate-800">{formatDate(os.dueDate)}</span></p><span className="block text-sm font-bold text-blue-700 mt-3">Abrir peças →</span></Link>)}{!orders.length && <p className="p-6 text-sm text-slate-500">Nenhuma OS aberta encontrada.</p>}</div>}
    <Modal open={machineOpen} onClose={()=>setMachineOpen(false)} title="Filtrar por máquina" size="lg"><div className="grid grid-cols-2 gap-2"><button onClick={()=>{setActiveMachineId('');setMachineOpen(false);}} className="min-h-14 rounded-xl bg-slate-100 text-sm font-bold">Todas as máquinas</button>{state.machines.filter(m=>m.status!=='Inativa'&&m.status!=='Manutenção').map(m=><button key={m.id} aria-pressed={activeMachineId===m.id} onClick={()=>{setActiveMachineId(m.id);setMachineOpen(false);}} className={`min-h-16 p-3 rounded-xl border text-left ${activeMachineId===m.id?'border-blue-500 bg-blue-50':'border-slate-200'}`}><strong className="text-sm">{m.code}</strong><span className="block text-xs text-slate-500 mt-1">{m.name}</span></button>)}</div></Modal>
    <QRScannerModal open={scannerOpen} onClose={()=>setScannerOpen(false)} onScanSuccess={onScan} />
    <AddProductionOperationModal compact open={adding} onClose={()=>setAdding(false)} onAdded={(osId,partId,operationId)=>navigate(`/colaborador/executar/${osId}/${partId}/${operationId}`)} />
  </div>;
};
