import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  RotateCcw,
  Eye,
  Clock,
  PauseCircle,
  CheckCircle2,
  PlayCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TimeLog } from '../../types';
import {
  formatDate,
  formatDateTime,
  formatDurationCompact,
  formatTimeOnly,
  getTimeLogMetrics,
} from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { ProductionDashboard } from '../../components/production/ProductionDashboard';

export const TimeLogsAdminPage: React.FC = () => {
  const { state, matchesDateFilter } = useApp();

  const [nowMs, setNowMs] = useState(Date.now());
  const [showHistory, setShowHistory] = useState(false);
  const [sectorFilter, setSectorFilter] = useState('Todos');
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [osSearch, setOsSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('Todos');
  const [operatorFilter, setOperatorFilter] = useState('Todos');
  const [machineFilter, setMachineFilter] = useState('Todos');
  const [opTypeFilter, setOpTypeFilter] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [selectedLog, setSelectedLog] = useState<TimeLog | null>(null);

  const enrichedLogs = useMemo(() => {
    return state.timeLogs
      .map((log) => {
        const os = state.workOrders.find((o) => o.id === log.osId);
        const client = state.clients.find((c) => c.id === os?.clientId);
        const part = os?.parts.find((p) => p.id === log.partId);
        const op = part?.operations.find((o) => o.id === log.operationId);
        const opType = state.operationTypes.find((t) => t.id === op?.operationTypeId);
        const operator = state.operators.find((o) => o.id === log.operatorId);
        const machine = state.machines.find((m) => m.id === log.machineId);
        const metrics = getTimeLogMetrics(log, nowMs);

        return {
          log,
          os,
          client,
          part,
          op,
          opType,
          operator,
          machine,
          metrics,
          dateStr: log.startedAt.slice(0, 10),
        };
      })
      .sort((a, b) => b.log.startedAt.localeCompare(a.log.startedAt));
  }, [state, nowMs]);

  const filtered = useMemo(() => {
    const q = osSearch.trim().toLowerCase();
    return enrichedLogs.filter((row) => {
      if (sectorFilter !== 'Todos' && (row.machine?.sector || 'Sem setor') !== sectorFilter) return false;
      if (!matchesDateFilter(row.dateStr)) return false;
      if (startDate && row.dateStr < startDate) return false;
      if (endDate && row.dateStr > endDate) return false;
      if (clientFilter !== 'Todos' && row.client?.id !== clientFilter) return false;
      if (operatorFilter !== 'Todos' && row.log.operatorId !== operatorFilter) return false;
      if (machineFilter !== 'Todos' && row.log.machineId !== machineFilter) return false;
      if (opTypeFilter !== 'Todos' && row.opType?.id !== opTypeFilter) return false;
      if (statusFilter !== 'Todos' && row.log.status !== statusFilter) return false;
      if (q) {
        const match =
          row.os?.number.toLowerCase().includes(q) ||
          row.os?.toolName.toLowerCase().includes(q) ||
          row.part?.name.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    enrichedLogs,
    sectorFilter,
    startDate,
    endDate,
    osSearch,
    clientFilter,
    operatorFilter,
    machineFilter,
    opTypeFilter,
    statusFilter,
    matchesDateFilter,
  ]);


  const clearFilters = () => {
    setSectorFilter('Todos');
    setStartDate('');
    setEndDate('');
    setOsSearch('');
    setClientFilter('Todos');
    setOperatorFilter('Todos');
    setMachineFilter('Todos');
    setOpTypeFilter('Todos');
    setStatusFilter('Todos');
  };

  const activeFilters = [sectorFilter !== 'Todos', clientFilter !== 'Todos', operatorFilter !== 'Todos', machineFilter !== 'Todos', opTypeFilter !== 'Todos', statusFilter !== 'Todos', Boolean(startDate), Boolean(endDate), Boolean(osSearch.trim())].filter(Boolean).length;
  const filterControls = (
    <details className="bg-white border border-slate-200/80 rounded-2xl shadow-xs group">
      <summary className="cursor-pointer p-3 text-xs font-bold text-slate-700 flex flex-wrap justify-between gap-2">
        <span>Filtrar produção {activeFilters > 0 ? `· ${activeFilters} filtros ativos` : '· todas as linhas e recursos'}</span>
        <span className="text-[10px] font-medium text-slate-400">Clique para ajustar os filtros</span>
      </summary>
      {startDate && endDate && startDate > endDate && <p role="alert" className="text-xs text-amber-800 bg-amber-50 p-3 rounded-xl">A data inicial deve ser anterior ou igual à data final.</p>}
      {/* Filters — Compactos */}
      <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={osSearch}
            onChange={(e) => setOsSearch(e.target.value)}
            placeholder="OS, ferramenta ou peça..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <select aria-label="Linha ou setor" value={sectorFilter} onChange={e => setSectorFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
          <option value="Todos">Todas as linhas / setores</option>
          {[...new Set(enrichedLogs.map(r => r.machine?.sector || 'Sem setor'))].sort().map(sector => <option key={sector} value={sector}>{sector}</option>)}
        </select>
        <select
          aria-label="Cliente"
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="Todos">Todos os clientes</option>
          {state.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Colaborador"
          value={operatorFilter}
          onChange={(e) => setOperatorFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="Todos">Todos os operadores</option>
          {[...new Set(enrichedLogs.filter(r => !r.operator).map(r => r.log.operatorId))].map(id => <option key={id} value={id}>Não cadastrado ({id})</option>)}
          {state.operators.map((op) => (
            <option key={op.id} value={op.id}>
              {op.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Máquina"
          value={machineFilter}
          onChange={(e) => setMachineFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="Todos">Todas as máquinas</option>
          {[...new Set(enrichedLogs.filter(r => !r.machine).map(r => r.log.machineId))].map(id => <option key={id} value={id}>Não cadastrada ({id})</option>)}
          {state.machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.code} — {m.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Tipo de operação"
          value={opTypeFilter}
          onChange={(e) => setOpTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="Todos">Todos os tipos de operação</option>
          {state.operationTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="Todos">Todos os status</option>
          <option value="Em execução">Em execução</option>
          <option value="Pausada">Pausada</option>
          <option value="Finalizada">Finalizada</option>
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
            title="Data inicial" aria-label="Data inicial"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
            title="Data final" aria-label="Data final"
          />
        </div>

        <button
          onClick={clearFilters}
          className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-medium"
        >
          <RotateCcw className="w-4 h-4" />
          Limpar Filtros
        </button>
      </div>

    </details>
  );

  return (
    <div className="space-y-3">
      <ProductionDashboard filters={filterControls} rows={filtered} onFilter={(dimension, id) => {
        if (dimension === 'machine') setMachineFilter(id);
        if (dimension === 'operator') setOperatorFilter(id);
        if (dimension === 'sector') setSectorFilter(id);
      }} onHistory={() => {
        setShowHistory(true);
        window.setTimeout(() => document.getElementById('production-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
      }} />

      <div id="production-history" className="scroll-mt-24 flex items-center justify-between gap-2 pt-2">
        <h2 className="text-sm font-extrabold">Apontamentos de origem · {filtered.length} registros</h2>
        <button type="button" onClick={() => setShowHistory(v => !v)} aria-expanded={showHistory} aria-controls="production-history-table" className="text-xs font-bold text-blue-700 px-3 py-2 bg-white border border-slate-200 rounded-xl">{showHistory ? 'Recolher histórico' : 'Ver histórico detalhado'}</button>
      </div>
      {showHistory && <div id="production-history-table">
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2 px-3">Data</th>
                <th className="py-2 px-3">OS</th>
                <th className="py-2 px-3">Ferramenta / Peça</th>
                <th className="py-2 px-3">Operação</th>
                <th className="py-2 px-3">Operador</th>
                <th className="py-2 px-3">Máquina</th>
                <th className="py-2 px-3">Início / Fim</th>
                <th className="py-2 px-3 text-right">Produtivo</th>
                <th className="py-2 px-3 text-right">Pausa</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Ver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-500">
                    Nenhum apontamento encontrado com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.log.id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-2 px-3 font-mono-num text-slate-600 whitespace-nowrap">
                      {formatDate(row.dateStr)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {row.os ? (
                        <Link
                          to={`/admin/ordens-servico/${row.os.id}`}
                          className="font-bold text-blue-900 hover:underline font-mono-num"
                        >
                          {row.os.number}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2 px-3 max-w-[200px]">
                      <div className="font-semibold text-slate-900 truncate">
                        {row.os?.toolName || '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{row.part?.name || '—'}</div>
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                      {row.opType?.name || '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                      {row.operator?.name.split(' ').slice(0, 2).join(' ') || `Não cadastrado (${row.log.operatorId})`}
                    </td>
                    <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                      {row.machine?.code || '—'}
                    </td>
                    <td className="py-2 px-3 font-mono-num text-[11px] text-slate-600 whitespace-nowrap">
                      {formatTimeOnly(row.log.startedAt)} →{' '}
                      {row.log.finishedAt ? formatTimeOnly(row.log.finishedAt) : '...'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num font-bold text-emerald-700 whitespace-nowrap">
                      {formatDurationCompact(row.metrics.productiveMs)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-amber-700 whitespace-nowrap">
                      {row.metrics.pauseMs > 0 ? formatDurationCompact(row.metrics.pauseMs) : '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${row.log.status === 'Finalizada'
                          ? 'bg-emerald-50 text-emerald-700'
                          : row.log.status === 'Pausada'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-blue-50 text-blue-700'
                          }`}
                      >
                        {row.log.status === 'Finalizada' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : row.log.status === 'Pausada' ? (
                          <PauseCircle className="w-3 h-3" />
                        ) : (
                          <PlayCircle className="w-3 h-3" />
                        )}
                        {row.log.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        onClick={() => setSelectedLog(row.log)}
                        className="p-1 rounded-lg text-slate-600 hover:bg-blue-100 hover:text-blue-700"
                        title="Ver histórico de intervalos"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      </div>}

      {/* Detail Modal */}
      {selectedLog && (() => {
        const m = getTimeLogMetrics(selectedLog, nowMs);
        const os = state.workOrders.find((o) => o.id === selectedLog.osId);
        const part = os?.parts.find((p) => p.id === selectedLog.partId);
        const op = part?.operations.find((o) => o.id === selectedLog.operationId);
        const opType = state.operationTypes.find((t) => t.id === op?.operationTypeId);
        const operator = state.operators.find((o) => o.id === selectedLog.operatorId);
        return (
          <Modal
            open={Boolean(selectedLog)}
            onClose={() => setSelectedLog(null)}
            title={`Histórico do Apontamento — ${os?.number || ''}`}
            subtitle={`${part?.name || ''} • ${opType?.name || ''} • ${operator?.name || ''}`}
            size="md"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] font-bold uppercase text-emerald-700">Produtivo</div>
                  <div className="text-lg font-extrabold text-emerald-900 font-mono-num">
                    {formatDurationCompact(m.productiveMs)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[11px] font-bold uppercase text-amber-700">Pausa</div>
                  <div className="text-lg font-extrabold text-amber-900 font-mono-num">
                    {formatDurationCompact(m.pauseMs)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
                  <div className="text-[11px] font-bold uppercase text-slate-600">Decorrido</div>
                  <div className="text-lg font-extrabold text-slate-900 font-mono-num">
                    {formatDurationCompact(m.elapsedMs)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-bold uppercase text-slate-500">Intervalos Produtivos</div>
                {selectedLog.productiveIntervals.map((iv, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono-num"
                  >
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                      {formatDateTime(iv.start)}
                    </span>
                    <span>→ {iv.end ? formatDateTime(iv.end) : 'Em andamento'}</span>
                  </div>
                ))}
              </div>

              {selectedLog.pauseIntervals.length > 0 && (
                <div className="space-y-2 text-xs">
                  <div className="font-bold uppercase text-slate-500">Intervalos de Pausa</div>
                  {selectedLog.pauseIntervals.map((iv, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-1 p-2.5 rounded-lg bg-amber-50 border border-amber-200 font-mono-num"
                    >
                      <span>
                        {formatDateTime(iv.start)}
                        {iv.reason ? (
                          <strong className="ml-2 font-sans text-amber-900">
                            • {iv.reason}
                          </strong>
                        ) : null}
                      </span>
                      <span>→ {iv.end ? formatDateTime(iv.end) : 'Pausado'}</span>
                    </div>
                  ))}
                </div>
              )}

              {selectedLog.notes && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <strong>Observação do operador:</strong> {selectedLog.notes}
                </div>
              )}
            </div>
          </Modal>
        );
      })()}
    </div>
  );
};
