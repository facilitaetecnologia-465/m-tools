import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatDateTime, formatDurationCompact, getTimeLogMetrics } from '../../utils/format';

export const OperatorHistoryPage: React.FC = () => {
  const { state,activeOperatorId } = useApp();
  const [limit,setLimit] = useState(20);
  const [now,setNow] = useState(Date.now());
  const logs = state.timeLogs.filter(t=>t.operatorId===activeOperatorId).sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
  const hasActive = logs.some(t=>t.status!=='Finalizada');
  useEffect(()=>{if(!hasActive)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[hasActive]);
  useEffect(()=>setLimit(20),[activeOperatorId]);
  const total = logs.reduce((sum,log)=>sum+getTimeLogMetrics(log,now).productiveMs,0);
  return <div className="max-w-5xl mx-auto space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-extrabold">Meu histórico</h1><span className="text-sm text-slate-500">{logs.length} registros · <strong className="text-emerald-700">{formatDurationCompact(total)}</strong> produtivo</span></header>
    {logs.slice(0,limit).map(log=>{
      const os=state.workOrders.find(o=>o.id===log.osId);
      const part=os?.parts.find(p=>p.id===log.partId);
      const op=part?.operations.find(o=>o.id===log.operationId);
      const metrics=getTimeLogMetrics(log,now);
      return <details key={log.id} className="bg-white rounded-2xl border border-slate-200"><summary className="p-4 cursor-pointer list-none flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-slate-500">{os?.number || 'OS'} · {formatDateTime(log.startedAt)}</p><h2 className="text-sm font-extrabold mt-1">{state.operationTypes.find(t=>t.id===op?.operationTypeId)?.name || 'Operação'} · {part?.name || 'Peça não cadastrada'}</h2></div><div className="text-right"><strong className="text-sm text-emerald-700">{formatDurationCompact(metrics.productiveMs)}</strong><span className="block text-xs text-slate-500 mt-1">{log.status} · Ver detalhes</span></div></summary><div className="border-t border-slate-100 p-4 text-xs text-slate-600 space-y-2"><p>Máquina: {state.machines.find(m=>m.id===log.machineId)?.code || 'Não cadastrada'}</p><p>Pausas: {formatDurationCompact(metrics.pauseMs)} · Decorrido: {formatDurationCompact(metrics.elapsedMs)}</p>{log.finishedAt&&<p>Finalizado em {formatDateTime(log.finishedAt)}</p>}{log.notes&&<p className="whitespace-pre-wrap">{log.notes}</p>}{os&&part&&op&&<Link to={`/colaborador/executar/${os.id}/${part.id}/${op.id}`} className="inline-flex min-h-11 items-center text-sm font-bold text-blue-700">Abrir operação →</Link>}</div></details>;
    })}
    {!logs.length&&<p className="p-8 text-center text-sm text-slate-500 bg-white rounded-xl border border-dashed">Você ainda não tem apontamentos.</p>}
    {logs.length>limit&&<button onClick={()=>setLimit(v=>v+20)} className="w-full min-h-12 rounded-xl border border-slate-200 bg-white text-sm font-bold">Mostrar mais registros</button>}
  </div>;
};
