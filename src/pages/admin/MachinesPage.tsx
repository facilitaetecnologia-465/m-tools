import React, { useMemo, useState } from 'react';
import { Activity, Clock3, Factory, UserRound, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatDurationCompact } from '../../utils/format';

const dayKey = () => new Date().toLocaleDateString('sv-SE');
const productiveMs = (log: any, now: number) => (log.productiveIntervals || []).reduce((sum: number, interval: any) => sum + Math.max(0, new Date(interval.end || now).getTime() - new Date(interval.start).getTime()), 0);

export const MachinesPage: React.FC = () => {
  const { state } = useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const today = dayKey();
  const now = Date.now();
  const cards = useMemo(() => state.machines.map(machine => {
    const logs = state.timeLogs.filter(log => log.machineId === machine.id && log.startedAt.slice(0, 10) === today);
    const hours = logs.reduce((sum, log) => sum + productiveMs(log, now), 0);
    const active = logs.find(log => log.status === 'Em execução' || log.status === 'Pausada');
    const operator = active ? state.operators.find(op => op.id === active.operatorId) : undefined;
    const orders = [...new Set(logs.map(log => log.osId))].map(id => ({ os: state.workOrders.find(order => order.id === id), logs: logs.filter(log => log.osId === id) })).filter(item => item.os);
    return { machine, logs, hours, active, operator, orders };
  }), [state.machines, state.timeLogs, state.operators, state.workOrders, today, now]);
  const detail = cards.find(card => card.machine.id === selected);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-blue-600">Produção por recurso</p><h1 className="text-2xl font-extrabold text-slate-900">Máquinas</h1><p className="text-sm text-slate-500 mt-1">Acompanhe utilização, operador e OS produzidas hoje.</p></div><div className="rounded-xl bg-white border border-slate-200 px-4 py-3 text-right"><span className="block text-[10px] uppercase font-bold text-slate-400">Data</span><strong className="text-sm text-slate-800">{new Date().toLocaleDateString('pt-BR')}</strong></div></div>
    {!cards.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">Nenhuma máquina cadastrada.</div> : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">{cards.map(card => <button key={card.machine.id} type="button" onClick={() => setSelected(card.machine.id)} className="text-left bg-white rounded-2xl border border-slate-200 p-4 hover:border-blue-400 hover:shadow-md transition"><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3 min-w-0"><div className={`w-11 h-11 rounded-xl flex items-center justify-center ${card.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}><Factory size={21}/></div><div className="min-w-0"><h2 className="font-extrabold text-slate-900 truncate">{card.machine.name}</h2><p className="text-xs text-slate-500">{card.machine.code} · {card.machine.type || 'Recurso'}</p></div></div><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${card.active ? 'bg-emerald-100 text-emerald-700' : card.machine.status === 'Manutenção' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{card.active ? 'Em produção' : card.machine.status}</span></div><div className="grid grid-cols-2 gap-2 mt-4"><div className="rounded-xl bg-blue-50 p-3"><span className="block text-[10px] font-bold uppercase text-blue-600">Horas hoje</span><strong className="block text-lg text-blue-900 mt-1">{formatDurationCompact(card.hours)}</strong></div><div className="rounded-xl bg-violet-50 p-3"><span className="block text-[10px] font-bold uppercase text-violet-600">OS produzidas</span><strong className="block text-lg text-violet-900 mt-1">{card.orders.length}</strong></div></div><p className="mt-3 text-xs text-slate-500 flex items-center gap-1"><UserRound size={14}/>{card.operator?.name || 'Nenhum operador em atividade'}</p><p className="mt-3 text-xs font-bold text-blue-700">Ver produção do dia →</p></button>)}</div>}
    {detail && <div className="fixed inset-0 z-40 bg-slate-950/30 p-4 flex items-center justify-center" onClick={() => setSelected(null)}><section className="w-full max-w-2xl max-h-[85vh] overflow-auto bg-white rounded-2xl shadow-xl p-5" onClick={event => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-blue-600">Detalhamento de hoje</p><h2 className="text-xl font-extrabold text-slate-900">{detail.machine.name}</h2><p className="text-xs text-slate-500">{detail.machine.code} · {formatDurationCompact(detail.hours)} trabalhadas</p></div><button type="button" onClick={() => setSelected(null)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold">Fechar</button></div><div className="mt-5 space-y-2">{detail.orders.map(item => <div key={item.os!.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3"><div><Link to={`/admin/ordens-servico/${item.os!.id}`} className="font-extrabold text-blue-700 hover:underline">{item.os!.number}</Link><p className="text-xs text-slate-600 mt-1">{item.os!.toolName}</p><p className="text-[11px] text-slate-400">{item.logs.length} apontamento(s)</p></div><span className="font-bold text-slate-800">{formatDurationCompact(item.logs.reduce((sum, log) => sum + productiveMs(log, now), 0))}</span></div>)}{!detail.orders.length && <p className="py-8 text-center text-sm text-slate-500">Nenhuma OS produzida nesta máquina hoje.</p>}</div></section></div>}
  </div>;
};

export default MachinesPage;
