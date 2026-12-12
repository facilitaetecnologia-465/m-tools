import React, { useMemo, useState } from 'react';
import { Download, Printer, Calendar, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  exportToCSV,
  formatCurrency,
  formatDurationCompact,
  getTimeLogMetrics,
  isOSOverdue,
} from '../../utils/format';

export const ReportsPage: React.FC = () => {
  const { state, matchesDateFilter } = useApp();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filteredLogs = useMemo(() => {
    return state.timeLogs.filter((log) => {
      const d = log.startedAt.slice(0, 10);
      if (!matchesDateFilter(d)) return false;
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });
}, [state.timeLogs, startDate, endDate, matchesDateFilter]);

const byOperator = useMemo(() => {
  return state.operators
    .map((op) => {
      const ms = filteredLogs
        .filter((l) => l.operatorId === op.id)
        .reduce((s, l) => s + getTimeLogMetrics(l).productiveMs, 0);
      return {
        name: op.name,
        short: op.name.split(' ')[0],
        hours: Number((ms / 3600000).toFixed(2)),
        ms,
        estimatedCost: (ms / 3600000) * op.hourlyRate,
      };
    })
    .sort((a, b) => b.ms - a.ms);
}, [state.operators, filteredLogs]);

const byOpType = useMemo(() => {
  return state.operationTypes
    .map((ot) => {
      let ms = 0;
      filteredLogs.forEach((log) => {
        const os = state.workOrders.find((o) => o.id === log.osId);
        const part = os?.parts.find((p) => p.id === log.partId);
        const op = part?.operations.find((o) => o.id === log.operationId);
        if (op?.operationTypeId === ot.id) {
          ms += getTimeLogMetrics(log).productiveMs;
        }
      });
      return {
        name: ot.name,
        hours: Number((ms / 3600000).toFixed(2)),
        ms,
      };
    })
    .sort((a, b) => b.ms - a.ms);
}, [state.operationTypes, state.workOrders, filteredLogs]);

const byMachine = useMemo(() => {
  return state.machines
    .map((m) => {
      const ms = filteredLogs
        .filter((l) => l.machineId === m.id)
        .reduce((s, l) => s + getTimeLogMetrics(l).productiveMs, 0);
      return {
        code: m.code,
        name: m.name,
        hours: Number((ms / 3600000).toFixed(2)),
        ms,
      };
    })
    .sort((a, b) => b.ms - a.ms);
}, [state.machines, filteredLogs]);

const byOS = useMemo(() => {
    return state.workOrders
      .filter((os) => matchesDateFilter(os.openedAt))
      .map((os) => {
        const osLogs = filteredLogs.filter((l) => l.osId === os.id);
        const ms = osLogs.reduce((s, l) => s + getTimeLogMetrics(l).productiveMs, 0);
        const laborCost = osLogs.reduce((sum, log) => {
          const op = state.operators.find((o) => o.id === log.operatorId);
          return sum + (getTimeLogMetrics(log).productiveMs / 3600000) * (op?.hourlyRate || state.defaultHourlyRate);
        }, 0);
        const directCost = state.financialEntries
          .filter((f) => f.osId === os.id && f.type === 'Saída' && matchesDateFilter(f.date))
          .reduce((s, f) => s + f.amount, 0);

        return {
          number: os.number,
          toolName: os.toolName,
          status: os.status,
          overdue: isOSOverdue(os),
          partsCount: os.parts.length,
          ms,
          hours: Number((ms / 3600000).toFixed(2)),
          totalEstimatedCost: laborCost + directCost,
        };
      });
  }, [state, filteredLogs, matchesDateFilter]);

const byPart = useMemo(() => {
  const rows: { osNumber: string; partCode: string; partName: string; ms: number; hours: number }[] = [];
  state.workOrders.forEach((os) => {
    os.parts.forEach((p) => {
      const ms = filteredLogs
        .filter((l) => l.partId === p.id)
        .reduce((s, l) => s + getTimeLogMetrics(l).productiveMs, 0);
      if (ms > 0) {
        rows.push({
          osNumber: os.number,
          partCode: p.code,
          partName: p.name,
          ms,
          hours: Number((ms / 3600000).toFixed(2)),
        });
      }
    });
  });
  return rows.sort((a, b) => b.ms - a.ms).slice(0, 10);
}, [state.workOrders, filteredLogs]);

const completedCount = state.workOrders.filter(
  (o) => o.status === 'Concluída' && matchesDateFilter(o.openedAt)
).length;
const overdueCount = state.workOrders.filter(
  (o) => isOSOverdue(o) && matchesDateFilter(o.openedAt)
).length;

const byPauseReason = useMemo(() => {
  const map = new Map<string, { reason: string; ms: number; count: number }>();
  filteredLogs.forEach((log) => {
    log.pauseIntervals.forEach((iv) => {
      const startMs = new Date(iv.start).getTime();
      const endMs = iv.end ? new Date(iv.end).getTime() : Date.now();
      const dur = Math.max(0, endMs - startMs);
      const key = iv.reason?.trim() || 'Sem motivo informado';
      const curr = map.get(key) || { reason: key, ms: 0, count: 0 };
      curr.ms += dur;
      curr.count += 1;
      map.set(key, curr);
    });
  });
  return Array.from(map.values())
    .map((item) => ({
      ...item,
      minutes: Math.round(item.ms / 60000),
    }))
    .sort((a, b) => b.ms - a.ms);
}, [filteredLogs]);

const handleExportOSCSV = () => {
  exportToCSV(
    'relatorio-ordens-servico-mandre.csv',
    ['OS', 'Ferramenta', 'Status', 'Atrasada', 'Peças', 'Horas Apontadas', 'Custo Estimado (R$)'],
    byOS.map((r) => [
      r.number,
      r.toolName,
      r.status,
      r.overdue ? 'Sim' : 'Não',
      r.partsCount,
      r.hours.toFixed(2),
      r.totalEstimatedCost.toFixed(2),
    ])
  );
};

const handleExportOperatorsCSV = () => {
  exportToCSV(
    'relatorio-horas-operadores-mandre.csv',
    ['Operador', 'Horas Produtivas', 'Custo Mão de Obra Estimado (R$)'],
    byOperator.map((r) => [r.name, r.hours.toFixed(2), r.estimatedCost.toFixed(2)])
  );
};

return (
  <div className="space-y-3.5">
    {/* Period Filter + Export Actions em 1 faixa */}
    <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 no-print">
      <div className="flex items-center gap-2 flex-wrap text-xs">
        <Calendar className="w-3.5 h-3.5 text-blue-600" />
        <span className="font-semibold text-slate-700">Período:</span>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
        />
        <span className="text-slate-400">até</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
        />
        {(startDate || endDate) && (
          <button
            onClick={() => {
              setStartDate('');
              setEndDate('');
            }}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Limpar
          </button>
        )}
        <span className="ml-2 text-emerald-700 font-bold">Concluídas: {completedCount}</span>
        <span className="text-red-600 font-bold">Atrasadas: {overdueCount}</span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          onClick={handleExportOSCSV}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600" />
          OS (CSV)
        </button>
        <button
          onClick={handleExportOperatorsCSV}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5 text-blue-600" />
          Operadores (CSV)
        </button>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0b192c] hover:bg-slate-800 text-white text-xs font-bold"
        >
          <Printer className="w-3.5 h-3.5" />
          Imprimir
        </button>
      </div>
    </div>

    {/* Charts Row — Compactos */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
      <div className="bg-white rounded-xl border border-slate-200 p-3.5">
        <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-blue-600" />
          Horas Trabalhadas por Operador
        </h3>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byOperator}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="short" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="h" />
              <Tooltip formatter={(v: number) => [`${v}h`, 'Produtivo']} />
              <Bar dataKey="hours" fill="#2563eb" radius={[5, 5, 0, 0]} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3.5">
        <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-sky-600" />
          Tempo por Tipo de Operação
        </h3>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byOpType}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="h" />
              <Tooltip formatter={(v: number) => [`${v}h`, 'Horas']} />
              <Bar dataKey="hours" fill="#0284c7" radius={[5, 5, 0, 0]} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>

    {/* Machine & Part Tables — Densas */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-bold text-xs uppercase text-slate-800">
          Tempo por Máquina
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
              <th className="py-1.5 px-3">Código</th>
              <th className="py-1.5 px-3">Máquina</th>
              <th className="py-1.5 px-3 text-right">Horas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {byMachine.map((m) => (
              <tr key={m.code}>
                <td className="py-1.5 px-3 font-mono-num font-bold text-blue-900">{m.code}</td>
                <td className="py-1.5 px-3 text-slate-800">{m.name}</td>
                <td className="py-1.5 px-3 text-right font-mono-num font-bold text-slate-900">
                  {formatDurationCompact(m.ms)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-bold text-xs uppercase text-slate-800">
          Top Peças por Tempo Consumido
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
              <th className="py-1.5 px-3">OS</th>
              <th className="py-1.5 px-3">Peça</th>
              <th className="py-1.5 px-3 text-right">Tempo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {byPart.map((p, idx) => (
              <tr key={idx}>
                <td className="py-1.5 px-3 font-mono-num font-bold text-blue-900">{p.osNumber}</td>
                <td className="py-1.5 px-3 text-slate-800">
                  <span className="font-mono-num text-[11px] text-slate-500 mr-1.5">{p.partCode}</span>
                  {p.partName}
                </td>
                <td className="py-1.5 px-3 text-right font-mono-num font-bold text-slate-900">
                  {formatDurationCompact(p.ms)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    {/* Tempo Perdido por Motivo de Parada */}
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-3.5 py-2 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between">
        <span className="font-bold text-xs uppercase text-amber-900">
          Ranking de Tempo em Paradas / Pausas por Motivo
        </span>
        <span className="text-[11px] font-bold text-amber-800">
          {byPauseReason.reduce((s, r) => s + r.count, 0)} parada(s) registrada(s)
        </span>
      </div>
      {byPauseReason.length === 0 ? (
        <div className="p-4 text-center text-xs text-slate-500">
          Nenhuma parada registrada no período selecionado.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-3">
          {byPauseReason.map((item) => (
            <div
              key={item.reason}
              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">{item.reason}</div>
                <div className="text-[10px] text-slate-500">{item.count} ocorrência(s)</div>
              </div>
              <span className="text-sm font-extrabold font-mono-num text-amber-700 shrink-0">
                {formatDurationCompact(item.ms)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>

    {/* Hours & Estimated Costs per OS */}
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <span className="font-bold text-sm text-slate-900">
          Horas e Custos Estimados por Ordem de Serviço
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <th className="py-3 px-4">OS</th>
              <th className="py-3 px-4">Ferramenta</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-center">Peças</th>
              <th className="py-3 px-4 text-right">Tempo Produtivo</th>
              <th className="py-3 px-4 text-right">Custo Total Estimado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {byOS.map((row) => (
              <tr key={row.number}>
                <td className="py-3 px-4 font-mono-num font-bold text-blue-900">{row.number}</td>
                <td className="py-3 px-4 font-semibold text-slate-900">{row.toolName}</td>
                <td className="py-3 px-4">
                  <span className="text-xs font-semibold text-slate-700">{row.status}</span>
                  {row.overdue && (
                    <span className="ml-2 text-[11px] font-bold text-red-600">(Atrasada)</span>
                  )}
                </td>
                <td className="py-3 px-4 text-center font-mono-num">{row.partsCount}</td>
                <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900">
                  {formatDurationCompact(row.ms)}
                </td>
                <td className="py-3 px-4 text-right font-mono-num font-bold text-blue-900">
                  {formatCurrency(row.totalEstimatedCost)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);
};
