import React, { useMemo, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, Cpu, Factory, PauseCircle, Users } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, formatDurationCompact } from '../../utils/format';
import { groupProduction, ProductionRow, summarizeProduction } from '../../utils/production';

const panel = 'bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 min-w-0';
const pct = (n: number | null) => n === null ? '—' : `${Math.round(n)}%`;

interface Props {
  rows: ProductionRow[];
  filters: React.ReactNode;
  onFilter: (dimension: 'machine' | 'operator' | 'sector', id: string) => void;
  onHistory: () => void;
}

export const ProductionDashboard: React.FC<Props> = ({ rows, filters, onFilter, onHistory }) => {
  const [measure, setMeasure] = useState<'hours' | 'completed' | 'plannedUnits'>('hours');
  const summary = useMemo(() => summarizeProduction(rows), [rows]);
  const machines = useMemo(() => groupProduction(rows, 'machine'), [rows]);
  const operators = useMemo(() => groupProduction(rows, 'operator'), [rows]);
  const sectors = useMemo(() => groupProduction(rows, 'sector'), [rows]);
  const daily = useMemo(() => {
    const groups = new Map<string, ProductionRow[]>();
    rows.forEach(row => { if (!groups.has(row.dateStr)) groups.set(row.dateStr, []); groups.get(row.dateStr)!.push(row); });
    return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([date, entries]) => {
      const m = summarizeProduction(entries);
      return { date, productive: +(m.productiveMs / 3600000).toFixed(2), pause: +(m.pauseMs / 3600000).toFixed(2) };
    });
  }, [rows]);
  const pauses = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach(row => row.log.pauseIntervals.forEach(iv => {
      const duration = Math.max(0, new Date(iv.end || Date.now()).getTime() - new Date(iv.start).getTime());
      if (Number.isFinite(duration)) map.set(iv.reason || 'Sem motivo informado', (map.get(iv.reason || 'Sem motivo informado') || 0) + duration);
    }));
    return [...map].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  const value = (r: ReturnType<typeof summarizeProduction>) => measure === 'hours' ? r.productiveMs / 3600000 : r[measure];
  const valueLabel = (r: ReturnType<typeof summarizeProduction>) => measure === 'hours' ? formatDurationCompact(r.productiveMs) : r[measure].toLocaleString('pt-BR');
  const leaders = machines[0];
  const missing = rows.filter(r => !r.operator || !r.machine || !r.part || !r.op).length;
  const ring = summary.efficiency ?? 0;
  const cards = [
    { label: 'Horas produtivas', value: formatDurationCompact(summary.productiveMs), sub: `${rows.length} apontamentos no recorte`, icon: Clock, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Operações concluídas', value: summary.completed, sub: `${summary.operations} operações com apontamento`, icon: CheckCircle2, color: 'text-blue-600 bg-blue-50' },
    { label: 'Qtd. prevista nas etapas concluídas', value: summary.plannedUnits, sub: 'Unidades do lote × etapas concluídas', icon: Factory, color: 'text-violet-600 bg-violet-50' },
    { label: 'Tempo em pausas', value: formatDurationCompact(summary.pauseMs), sub: `${summary.paused} apontamentos pausados no recorte`, icon: PauseCircle, color: 'text-amber-600 bg-amber-50' },
  ];
  function ranking(title: string, data: typeof machines, dimension: 'machine' | 'operator', icon: React.ReactNode, color: string) {
    const max = Math.max(1, ...data.map(value));
    const ranked = [...data].sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name));
    return <section className={panel}>
      <div className="flex items-center justify-between gap-2 mb-4"><h2 className="text-sm font-extrabold flex items-center gap-2">{icon}{title}</h2><span className="text-[10px] text-slate-400">Clique para analisar</span></div>
      <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
        {data.length === 0 && <p className="text-xs text-slate-500 py-8 text-center">Sem produção neste recorte.</p>}
        {ranked.map(row => <button type="button" key={row.id} onClick={() => onFilter(dimension, row.id)} className="block text-left w-full rounded-lg p-1 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-500" aria-label={`Analisar ${row.name}`}>
          <div className="flex justify-between gap-3 text-xs mb-1.5"><span className="font-bold truncate" title={row.name}>{row.name}</span><strong className="font-mono-num shrink-0">{valueLabel(row)}</strong></div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${color}`} style={{width: `${value(row) / max * 100}%`}} /></div>
          <div className="flex flex-wrap justify-between gap-1 text-[10px] text-slate-500 mt-1"><span>{row.completed} etapas concluídas · {row.plannedUnits} un. previstas</span><span>{formatDurationCompact(row.pauseMs)} pausa · {pct(row.efficiency)} produtivo</span></div>
        </button>)}
      </div>
    </section>;
  }
  return <div className="space-y-3">
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
      <section className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-slate-200 min-h-[172px] p-5 text-white flex flex-col justify-between">
        <img src="/cnc-hero-banner.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#041129]/95 via-[#072146]/90 to-[#065f46]/65" />
        <div className="relative"><p className="text-[10px] font-bold tracking-widest text-emerald-300">M.ANDRÉ TOOLS · INTELIGÊNCIA DE PRODUÇÃO</p><h1 className="text-2xl font-extrabold tracking-tight mt-2">Cada hora conta. Cada etapa aparece.</h1><p className="text-xs text-slate-200 mt-2">{summary.orders} ordens movimentadas · {machines.length} máquinas · {operators.length} colaboradores nos apontamentos</p></div>
        <div className="relative flex flex-wrap items-center gap-3 mt-4"><button onClick={onHistory} className="bg-white text-slate-900 rounded-full px-4 py-2 text-xs font-bold hover:bg-emerald-50">Explorar apontamentos <ArrowUpRight className="inline w-3.5 h-3.5" /></button><span className="text-[11px] text-emerald-200 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5" />Atualização automática a cada 30s</span></div>
      </section>
      <section className={`${panel} lg:col-span-4`}>
        <h2 className="text-xs font-extrabold">Aproveitamento do tempo apontado</h2>
        <div className="flex items-center gap-4 mt-3">
          <div className="relative w-24 h-24 shrink-0"><svg viewBox="0 0 100 100" className="-rotate-90"><circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="9" /><circle cx="50" cy="50" r="40" fill="none" stroke="#10b981" strokeWidth="9" strokeLinecap="round" strokeDasharray="251.33" strokeDashoffset={251.33 * (1 - ring / 100)} /></svg><div className="absolute inset-0 flex items-center justify-center font-extrabold text-xl">{pct(summary.efficiency)}</div></div>
          <div className="space-y-2 text-xs"><p><strong className="text-emerald-700">{formatDurationCompact(summary.productiveMs)}</strong> produtivo</p><p><strong className="text-amber-700">{formatDurationCompact(summary.pauseMs)}</strong> em pausa</p><p className="text-[10px] text-slate-500">Produtivo ÷ (produtivo + pausas).<br />Não representa ocupação da capacidade.</p></div>
        </div>
      </section>
    </div>
    {filters}
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">{cards.map(card => <section className={panel} key={card.label}><div className="flex items-start justify-between gap-2"><p className="text-xs font-semibold text-slate-500">{card.label}</p><span className={`p-2 rounded-xl ${card.color}`}><card.icon className="w-4 h-4" /></span></div><p className="text-2xl font-extrabold font-mono-num mt-2">{card.value}</p><p className="text-[10px] text-slate-500 mt-1">{card.sub}</p></section>)}</div>
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
      <section className={`${panel} xl:col-span-2`}><div className="flex items-center justify-between mb-4"><h2 className="text-sm font-extrabold">Ritmo de produção</h2><span className="text-[10px] text-slate-500">Horas por dia de início do apontamento</span></div>
        {daily.length ? <div className="h-52"><ResponsiveContainer width="100%" height="100%"><AreaChart data={daily} margin={{top:10,right:12,left:-20,bottom:0}}><defs><linearGradient id="productionFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="100%" stopColor="#10b981" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" /><XAxis dataKey="date" tickFormatter={d => formatDate(d).slice(0,5)} fontSize={10} tickLine={false} axisLine={false} /><YAxis fontSize={10} tickLine={false} axisLine={false} /><Tooltip labelFormatter={d => formatDate(String(d))} formatter={(v: number, name: string) => [`${v.toLocaleString('pt-BR')} h`, name]} /><Area type="monotone" dataKey="productive" name="Produtivo" stroke="#059669" fill="url(#productionFill)" strokeWidth={2.5} dot={daily.length === 1} /><Area type="monotone" dataKey="pause" name="Pausas" stroke="#f59e0b" fill="transparent" strokeWidth={2} dot={daily.length === 1} /></AreaChart></ResponsiveContainer></div> : <p className="h-52 flex items-center justify-center text-sm text-slate-500">Nenhum apontamento no período selecionado.</p>}
        <div className="flex gap-4 text-[10px] text-slate-500 mt-2"><span className="text-emerald-700">● Horas produtivas</span><span className="text-amber-600">● Horas em pausa</span></div>
      </section>
      <section className={panel}><h2 className="text-sm font-extrabold mb-4">Onde atuar agora</h2><div className="space-y-3 text-xs">
        <div className="rounded-xl bg-amber-50 p-3"><p className="font-bold text-amber-900 flex gap-1"><ArrowDownRight className="w-4 h-4" />Principal motivo de pausa</p><p className="mt-1 text-amber-800">{pauses[0] ? `${pauses[0][0]} · ${formatDurationCompact(pauses[0][1])}` : 'Nenhuma pausa registrada.'}</p></div>
        <div className="rounded-xl bg-emerald-50 p-3"><p className="font-bold text-emerald-900">Maior volume de horas</p><p className="mt-1 text-emerald-800">{leaders ? `${leaders.name} · ${formatDurationCompact(leaders.productiveMs)}` : 'Sem produção no recorte.'}</p></div>
        <p className="text-slate-500 leading-relaxed">{summary.running} apontamentos em execução no recorte. {missing > 0 ? `${missing} registros com vínculos ausentes; seus tempos continuam incluídos nos totais.` : 'Todos os registros possuem vínculos de produção.'}</p>
      </div></section>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1"><h2 className="text-sm font-extrabold">Produção por recurso</h2><div className="flex flex-wrap rounded-xl bg-white border border-slate-200 p-1 gap-1" role="group" aria-label="Medida dos gráficos">{([['hours','Horas produtivas'],['completed','Etapas concluídas'],['plannedUnits','Quantidade prevista']] as const).map(([key,label]) => <button key={key} onClick={() => setMeasure(key)} aria-pressed={measure === key} className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${measure === key ? 'bg-[#0b192c] text-white' : 'text-slate-500 hover:bg-slate-50'}`}>{label}</button>)}</div></div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{ranking('Produção por máquina', machines, 'machine', <Cpu className="w-4 h-4 text-blue-600" />, 'bg-gradient-to-r from-blue-600 to-cyan-400')}{ranking('Produção por colaborador', operators, 'operator', <Users className="w-4 h-4 text-violet-600" />, 'bg-gradient-to-r from-violet-600 to-indigo-400')}</div>
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-3"><section className={`${panel} xl:col-span-2`}><h2 className="text-sm font-extrabold">Linhas / setores de produção</h2><p className="text-[10px] text-slate-500 mt-1 mb-3">Agrupamento pelo setor cadastrado na máquina. Clique em uma linha para filtrar.</p><div className="overflow-x-auto"><table className="w-full text-left text-xs whitespace-nowrap"><thead className="text-[10px] uppercase text-slate-400 border-b border-slate-100"><tr><th className="py-2 pr-4">Linha / setor</th><th className="px-3">Produtivo</th><th className="px-3">Pausas</th><th className="px-3">Etapas concluídas</th><th className="px-3">Qtd. prevista</th></tr></thead><tbody>{sectors.map(row => <tr key={row.id} className="border-b border-slate-100 last:border-0"><td className="py-3 pr-4"><button onClick={() => onFilter('sector',row.id)} className="font-bold text-blue-900 hover:underline">{row.name}</button></td><td className="px-3 font-bold text-emerald-700">{formatDurationCompact(row.productiveMs)}</td><td className="px-3 text-amber-700">{formatDurationCompact(row.pauseMs)}</td><td className="px-3">{row.completed}</td><td className="px-3">{row.plannedUnits}</td></tr>)}</tbody></table>{!sectors.length && <p className="py-6 text-center text-slate-500">Nenhuma linha com apontamentos.</p>}</div></section>
      <section className={panel}><h2 className="text-sm font-extrabold mb-3">Distribuição das pausas</h2><div className="space-y-3 max-h-60 overflow-y-auto">{pauses.map(([reason,ms]) => <div key={reason}><div className="flex justify-between gap-2 text-xs"><span>{reason}</span><strong className="shrink-0 text-amber-700">{formatDurationCompact(ms)}</strong></div><div className="h-1.5 bg-amber-50 rounded-full mt-1.5"><div className="h-full rounded-full bg-amber-400" style={{width:`${summary.pauseMs ? ms / summary.pauseMs * 100 : 0}%`}} /></div></div>)}{!pauses.length && <p className="text-xs text-slate-500 py-6">Sem pausas no recorte.</p>}</div></section></div>
    <p className="text-[10px] leading-relaxed text-slate-500">Leitura dos dados: período aplicado à data de início dos apontamentos; horas incluem seus intervalos completos. Quantidade prevista soma o lote uma vez por operação finalizada; a mesma peça pode passar por várias etapas. Não representa peças acabadas nem medição de produção real ou refugos.</p>
  </div>;
};
