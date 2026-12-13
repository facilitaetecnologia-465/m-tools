import React, { useMemo, useState } from 'react';
import { Calendar, Factory, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatDurationCompact } from '../../utils/format';

const dayKey = (date = new Date()) => date.toLocaleDateString('sv-SE');
const formatBrDate = (isoDate: string) => {
  const [y, m, d] = isoDate.split('-');
  return y && m && d ? `${d}/${m}/${y}` : isoDate;
};
const productiveMs = (log: any, now: number) => (log.productiveIntervals || []).reduce((sum: number, interval: any) => sum + Math.max(0, new Date(interval.end || now).getTime() - new Date(interval.start).getTime()), 0);

export const MachinesPage: React.FC = () => {
  const { state } = useApp();
  const today = dayKey();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selected, setSelected] = useState<string | null>(null);
  const isToday = selectedDate === today;
  const now = Date.now();
  const cards = useMemo(() => state.machines.map(machine => {
    const logs = state.timeLogs.filter(log => log.machineId === machine.id && dayKey(new Date(log.startedAt)) === selectedDate);
    const hours = logs.reduce((sum, log) => sum + productiveMs(log, now), 0);
    const active = isToday ? logs.find(log => log.status === 'Em execução' || log.status === 'Pausada') : undefined;
    const latestLog = active || logs[logs.length - 1];
    const operator = latestLog ? state.operators.find(op => op.id === latestLog.operatorId) : undefined;
    const orders = [...new Set(logs.map(log => log.osId))].map(id => {
      const os = state.workOrders.find(order => order.id === id);
      const osLogs = logs.filter(log => log.osId === id);
      const items = osLogs.map(log => {
        const part = os?.parts.find(p => p.id === log.partId);
        const op = part?.operations.find(o => o.id === log.operationId);
        const opType = state.operationTypes.find(t => t.id === op?.operationTypeId);
        const opUser = state.operators.find(u => u.id === log.operatorId);
        return {
          id: log.id,
          partName: part?.name || 'Peça',
          opName: opType?.name || 'Operação',
          operatorName: opUser?.name || 'Operador',
          durationMs: productiveMs(log, now),
        };
      });
      return { os, logs: osLogs, items };
    }).filter(item => item.os);
    return { machine, logs, hours, active, operator, orders };
  }), [state.machines, state.timeLogs, state.operators, state.workOrders, state.operationTypes, selectedDate, isToday, now]);
  const detail = cards.find(card => card.machine.id === selected);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-blue-600">Produção por recurso</p>
        <h1 className="text-2xl font-extrabold text-slate-900">Máquinas</h1>
        <p className="text-sm text-slate-500 mt-1">Acompanhe utilização, operador e OS produzidas {isToday ? 'hoje' : `em ${formatBrDate(selectedDate)}`}.</p>
      </div>
      <div className="flex items-center gap-2">
        {!isToday && (
          <button
            type="button"
            onClick={() => setSelectedDate(today)}
            className="px-3 py-2 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 transition"
          >
            Hoje
          </button>
        )}
        <label className="rounded-xl bg-white border border-slate-200 px-3.5 py-2 flex items-center gap-2.5 shadow-xs cursor-pointer hover:border-blue-400 transition">
          <Calendar size={16} className="text-blue-600 shrink-0" />
          <div>
            <span className="block text-[10px] uppercase font-bold text-slate-400 leading-none">Data</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || today)}
              className="text-sm font-bold text-slate-800 bg-transparent outline-none cursor-pointer mt-0.5"
            />
          </div>
        </label>
      </div>
    </div>
    {!cards.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">Nenhuma máquina cadastrada.</div> : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">{cards.map(card => <button key={card.machine.id} type="button" onClick={() => setSelected(card.machine.id)} className="text-left bg-white rounded-2xl border border-slate-200 p-4 hover:border-blue-400 hover:shadow-md transition"><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3 min-w-0"><div className={`w-11 h-11 rounded-xl flex items-center justify-center ${card.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}><Factory size={21}/></div><div className="min-w-0"><h2 className="font-extrabold text-slate-900 truncate">{card.machine.name}</h2><p className="text-xs text-slate-500">{card.machine.code} · {card.machine.type || 'Recurso'}</p></div></div><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${card.active ? 'bg-emerald-100 text-emerald-700' : card.machine.status === 'Manutenção' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{card.active ? 'Em produção' : card.machine.status}</span></div><div className="grid grid-cols-2 gap-2 mt-4"><div className="rounded-xl bg-blue-50 p-3"><span className="block text-[10px] font-bold uppercase text-blue-600">{isToday ? 'Horas hoje' : 'Horas no dia'}</span><strong className="block text-lg text-blue-900 mt-1">{formatDurationCompact(card.hours)}</strong></div><div className="rounded-xl bg-violet-50 p-3"><span className="block text-[10px] font-bold uppercase text-violet-600">OS produzidas</span><strong className="block text-lg text-violet-900 mt-1">{card.orders.length}</strong></div></div><p className="mt-3 text-xs text-slate-500 flex items-center gap-1"><UserRound size={14}/>{card.operator?.name || (isToday ? 'Nenhum operador em atividade' : 'Sem operador registrado no dia')}</p><p className="mt-3 text-xs font-bold text-blue-700">Ver produção do dia →</p></button>)}</div>}
    {detail && <div className="fixed inset-0 z-40 bg-slate-950/30 p-4 flex items-center justify-center" onClick={() => setSelected(null)}><section className="w-full max-w-2xl max-h-[85vh] overflow-auto bg-white rounded-2xl shadow-xl p-5" onClick={event => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-blue-600">Detalhamento de {isToday ? 'hoje' : formatBrDate(selectedDate)}</p><h2 className="text-xl font-extrabold text-slate-900">{detail.machine.name}</h2><p className="text-xs text-slate-500">{detail.machine.code} · {formatDurationCompact(detail.hours)} trabalhadas</p></div><button type="button" onClick={() => setSelected(null)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold">Fechar</button></div><div className="mt-5 space-y-3">{detail.orders.map(item => <div key={item.os!.id} className="rounded-xl border border-slate-200 p-3 space-y-2"><div className="flex items-center justify-between gap-3"><div><Link to={`/admin/ordens-servico/${item.os!.id}`} className="font-extrabold text-blue-700 hover:underline">{item.os!.number}</Link><p className="text-xs text-slate-600 mt-0.5">{item.os!.toolName}</p></div><span className="font-bold text-slate-800">{formatDurationCompact(item.logs.reduce((sum, log) => sum + productiveMs(log, now), 0))}</span></div><div className="space-y-1 border-t border-slate-100 pt-2">{item.items.map(sub => <div key={sub.id} className="flex items-center justify-between text-[11px] text-slate-600"><span className="truncate">{sub.partName} · {sub.opName} ({sub.operatorName})</span><span className="font-mono font-semibold text-slate-700 shrink-0 ml-2">{formatDurationCompact(sub.durationMs)}</span></div>)}</div></div>)}{!detail.orders.length && <p className="py-8 text-center text-sm text-slate-500">Nenhuma OS produzida nesta máquina {isToday ? 'hoje' : `em ${formatBrDate(selectedDate)}`}.</p>}</div></section></div>}
  </div>;
};

export default MachinesPage;
