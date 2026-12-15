import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Printer,
  ChevronDown,
  ChevronRight,
  FileText,
  Clock,
  Calendar,
  Building2,
  User,
  Wrench,
  Eye,
  DollarSign,
  Tablet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AttachmentMeta, OSStatus, PartCostType } from '../../types';
import { generateId } from '../../utils/format';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDurationCompact,
  formatMinutes,
  getOperationProductiveMs,
  getOSProductiveMs,
  getOSProgress,
  getTimeLogMetrics,
  isOSOverdue,
} from '../../utils/format';
import {
  OperationStatusBadge,
  OSStatusBadge,
  PriorityBadge,
  ProgressBar,
} from '../../components/ui/Badges';
import { DrawingViewerModal } from '../../components/drawings/DrawingViewerModal';
import { AddProductionOperationModal } from '../../components/operator/AddProductionOperationModal';
import { OSPrintModal } from '../../components/print/OSPrintModal';
import { ManualTimeLogModal } from '../../components/production/ManualTimeLogModal';
import { Modal } from '../../components/ui/Modal';

export const WorkOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { state, updateWorkOrder, updateWorkOrderStatus, setRole, setActiveOperatorId } = useApp();

  const os = state.workOrders.find((o) => o.id === id);

  const [expandedParts, setExpandedParts] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    os?.parts.forEach((p) => {
      map[p.id] = true;
    });
    return map;
  });
  const [viewerAttachment, setViewerAttachment] = useState<{
    meta: AttachmentMeta;
    title: string;
  } | null>(null);
  const [addingPart, setAddingPart] = useState('');
  const [printSelection, setPrintSelection] = useState<{ partId?: string; operationId?: string }>({});
  const [showPrint, setShowPrint] = useState(false);
  const [manualLogTarget, setManualLogTarget] = useState<{ open: boolean; partId?: string; operationId?: string }>({ open: false });
  const [costPartId, setCostPartId] = useState('');
  const [costType, setCostType] = useState<PartCostType>('Matéria-prima');
  const [costAmount, setCostAmount] = useState('');
  const [costDescription, setCostDescription] = useState('');

  const osTimeLogs = useMemo(
    () => (os ? state.timeLogs.filter((t) => t.osId === os.id) : []),
    [state.timeLogs, os]
  );

  const osFinancial = useMemo(() => {
    if (!os) return null;
    const entries = state.financialEntries.filter((f) => f.osId === os.id);
    const realizedRevenue = entries
      .filter((f) => f.type === 'Entrada')
      .reduce((s, f) => s + f.amount, 0);
    const directCosts = entries
      .filter((f) => f.type === 'Saída')
      .reduce((s, f) => s + f.amount, 0);
    const partsCost = os.parts.reduce((sum, part) => sum + (part.estimatedCost || 0), 0);

    // Estimativa de mão de obra a partir dos apontamentos reais
    const laborEstimated = osTimeLogs.reduce((sum, log) => {
      const op = state.operators.find((o) => o.id === log.operatorId);
      const rate = op?.hourlyRate || state.defaultHourlyRate;
      const hours = getTimeLogMetrics(log).productiveMs / 3600000;
      return sum + hours * rate;
    }, 0);

    const plannedRevenue = os.estimatedRevenue || realizedRevenue;
    const estimatedMargin = plannedRevenue - directCosts - laborEstimated - partsCost;

    return {
      plannedRevenue,
      realizedRevenue,
      directCosts,
      partsCost,
      laborEstimated,
      estimatedMargin,
      entriesCount: entries.length,
    };
  }, [os, state.financialEntries, osTimeLogs, state.operators, state.defaultHourlyRate]);

  if (!os) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <p className="text-lg font-bold text-slate-900">Ordem de Serviço não encontrada</p>
        <Link
          to="/admin/ordens-servico"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
        >
          Voltar para Ordens de Serviço
        </Link>
      </div>
    );
  }

  const client = state.clients.find((c) => c.id === os.clientId);
  const resp = state.operators.find((o) => o.id === os.responsibleOperatorId);
  const progress = getOSProgress(os);
  const overdue = isOSOverdue(os);
  const totalProductiveMs = getOSProductiveMs(state.timeLogs, os.id);
  const totalEstimatedMin = os.parts.reduce(
    (sum, p) => sum + p.operations.reduce((s, op) => s + op.estimatedMinutes, 0),
    0
  );

  const togglePart = (partId: string) => {
    setExpandedParts((prev) => ({ ...prev, [partId]: !(prev[partId] ?? true) }));
  };

  const openPartCost = (partId: string) => { setCostPartId(partId); setCostType('Matéria-prima'); setCostAmount(''); setCostDescription(''); };
  const savePartCost = (event: React.FormEvent) => {
    event.preventDefault();
    const value = Number(costAmount.replace(/\./g, '').replace(',', '.'));
    if (!costPartId || !Number.isFinite(value) || value <= 0) return;
    updateWorkOrder({ ...os, parts: os.parts.map((part) => {
      if (part.id !== costPartId) return part;
      const costItems = [...(part.costItems || []), { id: generateId('pcost'), type: costType, amount: value, description: costDescription.trim() || undefined, createdAt: new Date().toISOString() }];
      return { ...part, costItems, estimatedCost: costItems.reduce((sum, item) => sum + item.amount, 0) };
    }) });
    setCostPartId('');
  };

  const openInOperatorMode = (operatorId: string, partId: string, operationId: string) => {
    if (operatorId) setActiveOperatorId(operatorId);
    setRole('operator');
    navigate(`/colaborador/executar/${os.id}/${partId}/${operationId}`);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            onClick={() => navigate('/admin/ordens-servico')}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 mt-0.5"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xl sm:text-2xl font-extrabold text-blue-900 font-mono-num">
                {os.number}
              </span>
              <OSStatusBadge status={os.status} overdue={overdue} />
              <PriorityBadge priority={os.priority} />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">{os.toolName}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setManualLogTarget({ open: true })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
          >
            <Clock className="w-4 h-4" />
            Apontamento Manual
          </button>
          <select
            value={os.status}
            onChange={(e) => updateWorkOrderStatus(os.id, e.target.value as OSStatus)}
            aria-label="Alterar status da OS"
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700"
          >
            <option value="Aberta">Status: Aberta</option>
            <option value="Em produção">Status: Em produção</option>
            <option value="Pausada">Status: Pausada</option>
            <option value="Concluída">Status: Concluída</option>
            <option value="Cancelada">Status: Cancelada</option>
          </select>

          <Link
            to={`/admin/ordens-servico/${os.id}/editar`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold"
          >
            <Edit3 className="w-4 h-4" />
            Editar
          </Link>

          <button
            onClick={() => { setPrintSelection({}); setShowPrint(true); }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b192c] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold shadow-sm"
          >
            <Printer className="w-4 h-4" />
            Imprimir peças / QR por peça
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-400">
            <Building2 className="w-4 h-4 text-blue-600" /> Cliente
          </div>
          <div className="text-sm font-bold text-slate-900">{client?.name || '—'}</div>
          <div className="text-xs text-slate-500">{client?.phone || ''}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-400">
            <Calendar className="w-4 h-4 text-blue-600" /> Prazos
          </div>
          <div className="text-sm font-bold text-slate-900">
            Entrega:{' '}
            <span className={overdue ? 'text-red-600' : 'text-slate-900'}>
              {formatDate(os.dueDate)}
            </span>
          </div>
          <div className="text-xs text-slate-500">Abertura: {formatDate(os.openedAt)}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-400">
            <Clock className="w-4 h-4 text-blue-600" /> Tempo Acumulado
          </div>
          <div className="text-xl font-extrabold text-blue-900 font-mono-num">
            {formatDurationCompact(totalProductiveMs)}
          </div>
          <div className="text-xs text-slate-500">
            Estimado: {formatMinutes(totalEstimatedMin)} • Líder: {resp?.name.split(' ')[0] || '—'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Progresso Geral</span>
            <span className="text-slate-700">
              {os.parts.reduce((s, p) => s + p.operations.filter((op) => op.status === 'Concluída').length, 0)}/
              {os.parts.reduce((s, p) => s + p.operations.length, 0)} ops
            </span>
          </div>
          <ProgressBar value={progress} size="md" />
          <div className="text-xs text-slate-500">{os.parts.length} peças cadastradas</div>
        </div>
      </div>

      {/* Description + General Attachments + Financial Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
            Escopo e Observações
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            {os.description || 'Nenhuma descrição informada.'}
          </p>
          {os.notes && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Observação:</strong> {os.notes}
            </div>
          )}

          {os.attachments.length > 0 && (
            <div className="pt-2">
              <div className="text-xs font-bold text-slate-500 uppercase mb-2">
                Anexos Gerais da OS
              </div>
              <div className="flex flex-wrap gap-2">
                {os.attachments.map((att) => (
                  <button
                    key={att.id}
                    onClick={() => setViewerAttachment({ meta: att, title: `${os.number} — ${att.name}` })}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-semibold text-blue-900 transition-colors"
                  >
                    <FileText className="w-4 h-4 text-blue-600" />
                    {att.name}
                    <Eye className="w-3.5 h-3.5 text-blue-600" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Linked Financial Summary */}
        {osFinancial && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                Resumo Financeiro da OS
              </h2>
              <Link to="/admin/financeiro" className="text-xs font-semibold text-blue-600 hover:underline">
                Lançar
              </Link>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Receita Prevista</span>
                <span className="font-bold text-slate-900 font-mono-num">
                  {formatCurrency(osFinancial.plannedRevenue)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Receita Lançada (Realizado)</span>
                <span className="font-bold text-emerald-700 font-mono-num">
                  {formatCurrency(osFinancial.realizedRevenue)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Custos Diretos Lançados</span>
                <span className="font-bold text-orange-700 font-mono-num">
                  {formatCurrency(osFinancial.directCosts)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Mão de Obra (Estimado)</span>
                <span className="font-bold text-blue-700 font-mono-num">
                  {formatCurrency(osFinancial.laborEstimated)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Custo estimado das peças</span>
                <span className="font-bold text-violet-700 font-mono-num">{formatCurrency(osFinancial.partsCost)}</span>
              </div>
              <div className="flex justify-between pt-1.5 text-sm">
                <span className="font-bold text-slate-800">Margem Estimada</span>
                <span
                  className={`font-extrabold font-mono-num ${
                    osFinancial.estimatedMargin >= 0 ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {formatCurrency(osFinancial.estimatedMargin)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <label className="flex items-start gap-3 p-4 rounded-xl border border-blue-200 bg-blue-50 text-sm text-blue-950">
        <input type="checkbox" checked={Boolean(os.routingOpen)} onChange={e => updateWorkOrder({ ...os, routingOpen: e.target.checked })} className="mt-1" />
        <span><strong>Roteiro em definição</strong><span className="block text-xs mt-1 text-blue-800">Enquanto marcado, finalizar as etapas não fecha a OS. Desmarque após revisar se todos os processos foram previstos.</span></span>
      </label>
      {/* Hierarchical View: OS -> Peças -> Operações -> Apontamentos */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            Estrutura Hierárquica: Peças → Operações → Apontamentos
          </h2>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div><p className="text-xs font-extrabold text-blue-950">Acesso rápido às peças</p><p className="text-[11px] text-blue-800">Clique para abrir a peça sem percorrer a OS inteira.</p></div>
            <span className="text-[10px] font-bold text-blue-700">{os.parts.length} peça(s)</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {os.parts.map((part, index) => {
              const cost = part.costItems?.length ? part.costItems.reduce((sum, item) => sum + item.amount, 0) : (part.estimatedCost || 0);
              const done = part.operations.filter((op) => op.status === 'Concluída').length;
              return <button key={`quick-${part.id}`} type="button" onClick={() => { setExpandedParts((prev) => ({ ...prev, [part.id]: true })); document.getElementById(`os-part-${part.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="min-w-[190px] text-left rounded-xl border border-white bg-white px-3 py-2 shadow-xs hover:border-blue-400 transition">
                <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase text-blue-700">Peça {index + 1}</span><span className="text-[10px] font-bold text-slate-400">{done}/{part.operations.length} etapas</span></div>
                <strong className="block text-sm text-slate-900 truncate mt-1">{part.code || 'Sem código'}</strong>
                <span className="block text-xs text-slate-600 truncate">{part.name || 'Sem nome'}</span>
                <span className="block text-[10px] text-slate-500 mt-1">Qtd. {part.quantity} · {formatCurrency(cost)} · {part.drawing ? 'Com desenho' : 'Sem desenho'}</span>
              </button>;
            })}
          </div>
        </div>

        {os.parts.map((part) => {
          const isOpen = expandedParts[part.id] ?? true;
          const partResp = state.operators.find((o) => o.id === part.operatorId);
          const partDoneOps = part.operations.filter((op) => op.status === 'Concluída').length;
          const partProgress =
            part.operations.length > 0
              ? Math.round((partDoneOps / part.operations.length) * 100)
              : 0;

          return (
            <div
              key={part.id}
              id={`os-part-${part.id}`}
              className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
            >
              {/* Part Row */}
              <div
                onClick={() => togglePart(part.id)}
                className="px-5 py-4 bg-slate-50/80 hover:bg-slate-100/70 cursor-pointer flex flex-wrap items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {isOpen ? (
                    <ChevronDown className="w-5 h-5 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-500 shrink-0" />
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-blue-900 text-white text-xs font-bold font-mono-num">
                    {part.code}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm sm:text-base truncate">
                      {part.name}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        (Qtd: {part.quantity})
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-3 flex-wrap mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3 h-3" /> {partResp?.name || '—'}
                      </span>
                      <span>Prazo: {formatDate(part.dueDate)}</span>
                      <span className="font-semibold text-violet-700">Custo: {formatCurrency(part.costItems?.length ? part.costItems.reduce((s, item) => s + item.amount, 0) : (part.estimatedCost || 0))}</span>
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center gap-3 flex-wrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button onClick={() => { setPrintSelection({ partId: part.id }); setShowPrint(true); }} className="px-3 py-1.5 rounded-xl border text-xs font-bold text-slate-700">Imprimir peça / QR</button>
                  <button onClick={() => openPartCost(part.id)} className="px-3 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-violet-700 text-xs font-bold">Adicionar custo</button>
                  <button disabled={os.status === 'Concluída' || os.status === 'Cancelada'} onClick={() => setAddingPart(part.id)} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-40">Acrescentar etapa</button>
                  {part.drawing && (
                    <button
                      onClick={() =>
                        setViewerAttachment({
                          meta: part.drawing!,
                          title: `${os.number} • ${part.code} — ${part.name}`,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Ver Desenho Técnico
                    </button>
                  )}
                  <div className="w-28">
                    <ProgressBar value={partProgress} />
                  </div>
                  <OperationStatusBadge status={part.status} />
                </div>
              </div>

              {/* Expanded Operations */}
              {isOpen && (
                <div className="divide-y divide-slate-100">
                  {part.description && (
                    <div className="px-5 py-2.5 text-xs text-slate-600 bg-white">
                      {part.description}
                    </div>
                  )}

                  {part.operations.length === 0 && <p className="px-5 py-4 text-xs text-slate-500">Sem roteiro definido. Acrescente uma etapa aqui ou no ambiente do colaborador.</p>}
                  {part.operations
                    .slice()
                    .sort((a, b) => a.sequence - b.sequence)
                    .map((op) => {
                      const typeName =
                        state.operationTypes.find((t) => t.id === op.operationTypeId)?.name ||
                        'Operação';
                      const machine = state.machines.find((m) => m.id === op.machineId);
                      const operator = state.operators.find((o) => o.id === op.operatorId);
                      const opLogs = osTimeLogs.filter((t) => t.operationId === op.id);
                      const opProductiveMs = getOperationProductiveMs(state.timeLogs, op.id);

                      return (
                        <div key={op.id} className="p-4 sm:px-6 bg-white space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 font-mono-num">
                                {op.sequence}
                              </span>
                              <div>
                                <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                  <Wrench className="w-3.5 h-3.5 text-blue-600" />
                                  {typeName}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                  Máquina: <strong className="text-slate-700">{machine?.name || 'Definir na execução'}</strong> •
                                  Operador: <strong className="text-slate-700">{operator?.name || 'Definir na execução'}</strong>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 flex-wrap">
                              <div className="text-right text-xs">
                                <div className="text-slate-500">
                                  Est.: <span className="font-mono-num">{op.estimatedMinutes > 0 ? formatMinutes(op.estimatedMinutes) : 'Sem estimativa'}</span>
                                </div>
                                <div className="font-bold text-blue-900 font-mono-num">
                                  Real: {formatDurationCompact(opProductiveMs)}
                                </div>
                              </div>
                              <button onClick={() => { setPrintSelection({ partId: part.id, operationId: op.id }); setShowPrint(true); }} className="px-3 py-1.5 rounded-lg border text-xs font-bold text-slate-700">Imprimir etapa</button>
                              <OperationStatusBadge status={op.status} />
                              {op.status !== 'Concluída' && (
                                <button
                                  onClick={() => openInOperatorMode(op.operatorId, part.id, op.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-semibold"
                                  title="Abrir esta operação no terminal do operador"
                                >
                                  <Tablet className="w-3.5 h-3.5" />
                                  Executar
                                </button>
                              )}
                            </div>
                          </div>

                          {op.source === 'shopfloor' && <p className="ml-10 text-[11px] text-blue-700">Etapa acrescentada durante a produção{op.createdAt ? ` · ${formatDateTime(op.createdAt)}` : ''}</p>}
                          {op.notes && <p className="ml-10 text-xs text-slate-600">{op.notes}</p>}
                          {/* Operation TimeLogs */}
                          {opLogs.length > 0 && (
                            <div className="ml-10 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Apontamentos Registrados ({opLogs.length})
                              </div>
                              {opLogs.map((log) => {
                                const m = getTimeLogMetrics(log);
                                const logOp = state.operators.find((o) => o.id === log.operatorId);
                                return (
                                  <div
                                    key={log.id}
                                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 pt-1 border-t border-slate-200/60 first:border-t-0 first:pt-0"
                                  >
                                    <div>
                                      <span className="font-semibold">{logOp?.name}</span> •{' '}
                                      <span>Início: {formatDateTime(log.startedAt)}</span>
                                      {log.finishedAt && (
                                        <span> • Fim: {formatDateTime(log.finishedAt)}</span>
                                      )}
                                      {log.notes && (
                                        <span className="block text-slate-500 italic mt-0.5">
                                          “{log.notes}”
                                        </span>
                                      )}
                                    </div>
                                    <div className="font-mono-num font-semibold text-slate-900 flex items-center gap-3">
                                      <span className="text-emerald-700">
                                        Produtivo: {formatDurationCompact(m.productiveMs)}
                                      </span>
                                      {m.pauseMs > 0 && (
                                        <span className="text-amber-700">
                                          Pausa: {formatDurationCompact(m.pauseMs)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={Boolean(costPartId)} onClose={() => setCostPartId('')} title="Lançar custo da peça" subtitle={os.parts.find((part) => part.id === costPartId)?.code || ''}>
        <form onSubmit={savePartCost} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-bold text-slate-700">Tipo de custo<select value={costType} onChange={(e) => setCostType(e.target.value as PartCostType)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 bg-white text-sm"><option>Matéria-prima</option><option>Terceirização</option><option>Mão de obra</option><option>Máquina</option><option>Outros</option></select></label>
            <label className="text-xs font-bold text-slate-700">Valor do custo<input required type="number" min="0.01" step="0.01" value={costAmount} onChange={(e) => setCostAmount(e.target.value)} placeholder="R$ 0,00" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono-num" /></label>
          </div>
          <label className="text-xs font-bold text-slate-700 block">Descrição / fornecedor (opcional)<input value={costDescription} onChange={(e) => setCostDescription(e.target.value)} placeholder="Ex.: aço H13, tratamento, horas de máquina..." className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
          <button type="submit" className="w-full rounded-xl bg-violet-600 hover:bg-violet-700 text-white py-3 text-sm font-bold">Salvar custo da peça</button>
        </form>
      </Modal>
      <DrawingViewerModal
        attachment={viewerAttachment?.meta || null}
        title={viewerAttachment?.title}
        onClose={() => setViewerAttachment(null)}
      />

      <AddProductionOperationModal open={Boolean(addingPart)} osId={os.id} partId={addingPart || undefined} onClose={() => setAddingPart('')} />
      <OSPrintModal initialPartId={printSelection.partId} initialOperationId={printSelection.operationId} os={showPrint ? os : null} onClose={() => setShowPrint(false)} />
      <ManualTimeLogModal
        open={manualLogTarget.open}
        initialOsId={os.id}
        initialPartId={manualLogTarget.partId}
        initialOperationId={manualLogTarget.operationId}
        onClose={() => setManualLogTarget({ open: false })}
      />
    </div>
  );
};
