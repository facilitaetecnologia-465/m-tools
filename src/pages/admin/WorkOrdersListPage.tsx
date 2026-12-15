import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Eye,
  Edit3,
  Printer,
  RotateCcw,
  Kanban,
  LayoutGrid,
  List,
  Calendar,
  Layers,
  Building2,
  ArrowRight,
  AlertTriangle,
  Play,
  Pause,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { OSStatus, WorkOrder } from '../../types';
import { formatDate, getOSProgress, isOSOverdue } from '../../utils/format';
import { OSStatusBadge, PriorityBadge, ProgressBar } from '../../components/ui/Badges';
import { OSPrintModal } from '../../components/print/OSPrintModal';
import { ManualTimeLogModal } from '../../components/production/ManualTimeLogModal';

type ViewMode = 'kanban' | 'cards' | 'list';

const KANBAN_COLUMNS: {
  status: OSStatus;
  label: string;
  subtitle: string;
  cardBg: string;
  iconBg: string;
  barBg: string;
  barTrack: string;
  borderColor: string;
  icon: React.ReactNode;
}[] = [
    {
      status: 'Aberta',
      label: 'Em Aberto',
      subtitle: 'Ordens aguardando início',
      cardBg: 'bg-gradient-to-r from-[#eef5ff] to-[#e4f0ff] border-blue-200/80',
      iconBg: 'bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-sm shadow-blue-500/30',
      barBg: 'bg-blue-600',
      barTrack: 'bg-blue-200/70',
      borderColor: 'border-t-blue-600',
      icon: <Play className="w-4 h-4 fill-white" />,
    },
    {
      status: 'Em produção',
      label: 'Em Andamento',
      subtitle: 'Em produção na oficina',
      cardBg: 'bg-gradient-to-r from-[#f1effe] to-[#e8e5ff] border-indigo-200/80',
      iconBg: 'bg-gradient-to-br from-indigo-600 to-violet-500 text-white shadow-sm shadow-indigo-500/30',
      barBg: 'bg-indigo-600',
      barTrack: 'bg-indigo-200/70',
      borderColor: 'border-t-indigo-600',
      icon: <Pause className="w-4 h-4 fill-white" />,
    },
    {
      status: 'Pausada',
      label: 'Pausada',
      subtitle: 'Aguardando retomada',
      cardBg: 'bg-gradient-to-r from-[#fff5eb] to-[#ffebd6] border-orange-200/80',
      iconBg: 'bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-sm shadow-orange-500/30',
      barBg: 'bg-orange-500',
      barTrack: 'bg-orange-200/70',
      borderColor: 'border-t-orange-500',
      icon: <Clock className="w-4 h-4" />,
    },
    {
      status: 'Concluída',
      label: 'Finalizada',
      subtitle: 'Concluídas no período',
      cardBg: 'bg-gradient-to-r from-[#ecfdf3] to-[#dcfce7] border-emerald-200/80',
      iconBg: 'bg-gradient-to-br from-emerald-600 to-green-500 text-white shadow-sm shadow-emerald-500/30',
      barBg: 'bg-emerald-600',
      barTrack: 'bg-emerald-200/70',
      borderColor: 'border-t-emerald-500',
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
  ];

export const WorkOrdersListPage: React.FC = () => {
  const { state, updateWorkOrderStatus, matchesDateFilter } = useApp();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [draggingOsId, setDraggingOsId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<OSStatus | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Todas');
  const [clientFilter, setClientFilter] = useState<string>('Todos');
  const [operatorFilter, setOperatorFilter] = useState<string>('Todos');
  const [printOs, setPrintOs] = useState<WorkOrder | null>(null);
  const [manualLogModal, setManualLogModal] = useState<{ open: boolean; osId?: string }>({ open: false });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.workOrders.filter((os) => {
      if (!matchesDateFilter(os.openedAt)) return false;

      if (statusFilter === 'Atrasadas') {
        if (!isOSOverdue(os)) return false;
      } else if (statusFilter !== 'Todas' && os.status !== statusFilter) {
        return false;
      }

      if (clientFilter !== 'Todos' && os.clientId !== clientFilter) return false;

      if (operatorFilter !== 'Todos') {
        const assignedToOp =
          os.responsibleOperatorId === operatorFilter ||
          os.parts.some(
            (p) =>
              p.operatorId === operatorFilter ||
              p.operations.some((op) => op.operatorId === operatorFilter)
          );
        if (!assignedToOp) return false;
      }

      if (q) {
        const clientName =
          state.clients.find((c) => c.id === os.clientId)?.name.toLowerCase() || '';
        const match =
          os.number.toLowerCase().includes(q) ||
          os.toolName.toLowerCase().includes(q) ||
          clientName.includes(q);
        if (!match) return false;
      }

      return true;
    });
}, [state.workOrders, state.clients, search, statusFilter, clientFilter, operatorFilter, matchesDateFilter]);

const clearFilters = () => {
  setSearch('');
  setStatusFilter('Todas');
  setClientFilter('Todos');
  setOperatorFilter('Todos');
};

const getNextStatus = (current: OSStatus): OSStatus | null => {
  if (current === 'Aberta') return 'Em produção';
  if (current === 'Em produção') return 'Concluída';
  if (current === 'Pausada') return 'Em produção';
  return null;
};

const renderOSCard = (os: WorkOrder, compact = false) => {
  const client = state.clients.find((c) => c.id === os.clientId);
  const resp = state.operators.find((o) => o.id === os.responsibleOperatorId);
  const progress = getOSProgress(os);
  const overdue = isOSOverdue(os);
  const nextStatus = getNextStatus(os.status);
  const colStyle =
    KANBAN_COLUMNS.find((c) => c.status === os.status)?.borderColor || 'border-t-slate-400';

  return (
    <div
      key={os.id}
      draggable={viewMode === 'kanban'}
      onDragStart={(e) => {
        setDraggingOsId(os.id);
        e.dataTransfer.setData('text/plain', os.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragEnd={() => {
        setDraggingOsId(null);
        setDragOverStatus(null);
      }}
      onClick={() => navigate(`/admin/ordens-servico/${os.id}`)}
      className={`bg-white rounded-xl border border-slate-200 border-t-[3px] ${colStyle} p-2.5 shadow-2xs hover:shadow-sm hover:border-blue-300 cursor-pointer transition-all flex flex-col justify-between gap-2 ${draggingOsId === os.id ? 'opacity-45 scale-[0.98]' : ''
        }`}
    >
      <div className="space-y-1.5">
        {/* Topo: Número + Prioridade + Atraso */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <span className="text-xs font-extrabold text-blue-900 font-mono-num">
            {os.number}
          </span>
          <div className="flex items-center gap-1">
            {overdue && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                <AlertTriangle className="w-2.5 h-2.5" /> Atraso
              </span>
            )}
            <PriorityBadge priority={os.priority} />
          </div>
        </div>

        {/* Título da Ferramenta */}
        <div>
          <h3 className="font-bold text-slate-900 text-xs leading-snug line-clamp-2">
            {os.toolName}
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 truncate">
            <Building2 className="w-3 h-3 shrink-0 text-slate-400" />
            <span className="truncate">{client?.name || '—'}</span>
          </p>
        </div>

        {/* Progresso */}
        <ProgressBar value={progress} />

        {/* Meta: Peças, Prazo */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Layers className="w-3 h-3 text-blue-600" />
            {os.parts.length}pç
          </span>
          <span
            className={`inline-flex items-center gap-1 font-mono-num ${overdue ? 'text-red-600 font-bold' : ''
              }`}
          >
            <Calendar className="w-3 h-3" />
            {formatDate(os.dueDate)}
          </span>
        </div>
      </div>

      {/* Rodapé do Card: Operador + Ações */}
      <div
        className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {resp?.imageUrl ? (
            <img
              src={resp.imageUrl}
              alt={resp.name}
              className="w-5 h-5 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-5 h-5 rounded-full bg-blue-900 text-white text-[9px] font-bold flex items-center justify-center shrink-0">
              {(resp?.name || 'OP')
                .split(' ')
                .slice(0, 2)
                .map((n) => n[0])
                .join('')}
            </div>
          )}
          <span className="text-[11px] text-slate-600 truncate">
            {resp?.name.split(' ')[0] || '—'}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {!compact && nextStatus && (
            <button
              onClick={() => updateWorkOrderStatus(os.id, nextStatus)}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-[10px] font-bold transition-colors"
              title={`Mover para ${nextStatus}`}
            >
              <ArrowRight className="w-3 h-3" />
              {nextStatus === 'Em produção' ? 'Iniciar' : 'Fechar'}
            </button>
          )}
          <button
            onClick={() => setManualLogModal({ open: true, osId: os.id })}
            className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
            title="Lançar apontamento manual nesta OS"
          >
            <Clock className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setPrintOs(os)}
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            title="Imprimir peças e QR Codes individuais"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => navigate(`/admin/ordens-servico/${os.id}/editar`)}
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            title="Editar OS"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

return (
  <div className="space-y-3">
    {/* Filters + View Switcher + Nova OS */}
    <div className="flex flex-wrap items-center justify-end gap-2">

      <div className="flex items-center gap-2.5 flex-wrap">
        {/* Seletor Kanban / Cards / Lista */}
        <div className="inline-flex items-center bg-white border border-slate-200 p-1 rounded-xl shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${viewMode === 'kanban'
                ? 'bg-[#0b192c] text-white'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Kanban
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${viewMode === 'cards'
                ? 'bg-[#0b192c] text-white'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${viewMode === 'list'
                ? 'bg-[#0b192c] text-white'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <List className="w-3.5 h-3.5" />
            Lista
          </button>
        </div>

        <button
          type="button"
          onClick={() => setManualLogModal({ open: true })}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors"
        >
          <Clock className="w-4 h-4" />
          Apontamento Manual
        </button>

        <Link
          to="/admin/ordens-servico/nova"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nova OS
        </Link>
      </div>
    </div>

    {/* Filters */}
    <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2">
      <div className="lg:col-span-2 relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por número, cliente ou ferramenta..."
          className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
      </div>

      <select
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
        value={operatorFilter}
        onChange={(e) => setOperatorFilter(e.target.value)}
        className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
      >
        <option value="Todos">Todos os operadores</option>
        {state.operators.map((op) => (
          <option key={op.id} value={op.id}>
            {op.name}
          </option>
        ))}
      </select>

      <div className="flex gap-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="Todas">Todos status</option>
          <option value="Aberta">Abertas</option>
          <option value="Em produção">Em andamento</option>
          <option value="Pausada">Pausadas</option>
          <option value="Concluída">Finalizadas</option>
          <option value="Atrasadas">Atrasadas</option>
        </select>
        <button
          type="button"
          onClick={clearFilters}
          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
          title="Limpar filtros"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>

    {/* VIEW 1: KANBAN (com Drag & Drop entre colunas) */}
    {viewMode === 'kanban' && (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5 items-start">
        {KANBAN_COLUMNS.map((col) => {
          const colOrders = filtered.filter((o) => o.status === col.status);
          const isOver = dragOverStatus === col.status;
          return (
            <div
              key={col.status}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverStatus !== col.status) setDragOverStatus(col.status);
              }}
              onDragLeave={() => {
                if (dragOverStatus === col.status) setDragOverStatus(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData('text/plain') || draggingOsId;
                setDragOverStatus(null);
                setDraggingOsId(null);
                if (droppedId) {
                  const targetOs = state.workOrders.find((o) => o.id === droppedId);
                  if (targetOs && targetOs.status !== col.status) {
                    updateWorkOrderStatus(droppedId, col.status);
                  }
                }
              }}
              className={`rounded-xl border p-2 space-y-2 transition-colors min-h-[180px] ${isOver
                  ? 'bg-blue-50/90 border-blue-500 ring-2 ring-blue-300/60'
                  : 'bg-slate-100/80 border-slate-200/80'
                }`}
            >
              <div
                className={`rounded-xl border p-2.5 shadow-2xs space-y-2 ${col.cardBg}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${col.iconBg}`}
                    >
                      {col.icon}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {col.label}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{col.subtitle}</div>
                    </div>
                  </div>
                  <span className="text-xl font-extrabold text-slate-900 font-mono-num pr-1">
                    {colOrders.length}
                  </span>
                </div>
                <div className={`w-full h-1.5 rounded-full overflow-hidden ${col.barTrack}`}>
                  <div
                    className={`h-full rounded-full ${col.barBg}`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (colOrders.length / Math.max(1, filtered.length)) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                {colOrders.length === 0 ? (
                  <div className="text-center py-5 text-[11px] text-slate-400 border border-dashed border-slate-300 rounded-lg bg-white/50">
                    Nenhuma OS
                  </div>
                ) : (
                  colOrders.map((os) => renderOSCard(os, false))
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}

    {/* VIEW 2: CARDS */}
    {viewMode === 'cards' && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
            Nenhuma ordem de serviço encontrada.
          </div>
        ) : (
          filtered.map((os) => renderOSCard(os, false))
        )}
      </div>
    )}

    {/* VIEW 3: LISTA */}
    {viewMode === 'list' && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">OS</th>
                <th className="py-3.5 px-4">Cliente</th>
                <th className="py-3.5 px-4">Ferramenta / Projeto</th>
                <th className="py-3.5 px-4">Prazo</th>
                <th className="py-3.5 px-4 text-center">Peças</th>
                <th className="py-3.5 px-4 w-36">Progresso</th>
                <th className="py-3.5 px-4">Responsável</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((os) => {
                const client = state.clients.find((c) => c.id === os.clientId);
                const resp = state.operators.find((o) => o.id === os.responsibleOperatorId);
                const progress = getOSProgress(os);
                const overdue = isOSOverdue(os);
                return (
                  <tr
                    key={os.id}
                    onClick={() => navigate(`/admin/ordens-servico/${os.id}`)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-bold text-blue-900 font-mono-num whitespace-nowrap">
                      {os.number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 max-w-[180px] truncate">
                      {client?.name || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 max-w-[230px] truncate">
                      {os.toolName}
                    </td>
                    <td
                      className={`py-3.5 px-4 font-mono-num whitespace-nowrap ${overdue ? 'text-red-600 font-bold' : 'text-slate-700'
                        }`}
                    >
                      {formatDate(os.dueDate)}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-slate-700 font-mono-num">
                      {os.parts.length}
                    </td>
                    <td className="py-3.5 px-4">
                      <ProgressBar value={progress} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {resp?.name.split(' ').slice(0, 2).join(' ') || '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <OSStatusBadge status={os.status} overdue={overdue} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div
                        className="inline-flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => navigate(`/admin/ordens-servico/${os.id}`)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-blue-100 hover:text-blue-700"
                          title="Visualizar"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => navigate(`/admin/ordens-servico/${os.id}/editar`)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                          title="Editar"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setManualLogModal({ open: true, osId: os.id })}
                          className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
                          title="Lançar apontamento manual nesta OS"
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setPrintOs(os)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                          title="Imprimir peças e QR Codes individuais"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    )}

    <OSPrintModal os={printOs} onClose={() => setPrintOs(null)} />
    <ManualTimeLogModal
      open={manualLogModal.open}
      initialOsId={manualLogModal.osId}
      onClose={() => setManualLogModal({ open: false })}
    />
  </div>
);
};
