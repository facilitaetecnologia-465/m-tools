import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Plus,
  CheckCircle2,
  Zap,
  Trash2,
  Calendar,
  Wrench,
  User,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../ui/Modal';

interface ManualTimeLogModalProps {
  open: boolean;
  onClose: () => void;
  initialOsId?: string;
  initialPartId?: string;
  initialOperationId?: string;
}

interface SessionEntry {
  logId: string;
  osNumber: string;
  partLabel: string;
  opLabel: string;
  operatorName: string;
  machineName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationLabel: string;
}

function getLocalDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutesToAdd);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function formatDurationPreview(startTime: string, endTime: string, pauseMinutes: number): { valid: boolean; label: string; minutes: number } {
  if (!startTime || !endTime) return { valid: false, label: '—', minutes: 0 };
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if (!Number.isFinite(sh) || !Number.isFinite(sm) || !Number.isFinite(eh) || !Number.isFinite(em)) {
    return { valid: false, label: '—', minutes: 0 };
  }
  const diff = eh * 60 + em - (sh * 60 + sm) - Math.max(0, pauseMinutes || 0);
  if (diff <= 0) return { valid: false, label: 'Inválido', minutes: diff };
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return {
    valid: true,
    label: h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`,
    minutes: diff,
  };
}

export const ManualTimeLogModal: React.FC<ManualTimeLogModalProps> = ({
  open,
  onClose,
  initialOsId,
  initialPartId,
  initialOperationId,
}) => {
  const { state, addManualTimeLog, deleteTimeLog } = useApp();

  const sortedWorkOrders = useMemo(
    () => [...state.workOrders].sort((a, b) => b.number.localeCompare(a.number)),
    [state.workOrders]
  );

  const [osId, setOsId] = useState('');
  const [partId, setPartId] = useState('');
  const [operationId, setOperationId] = useState('');
  const [operationTypeId, setOperationTypeId] = useState('');
  const [machineId, setMachineId] = useState('');
  const [operatorId, setOperatorId] = useState('');
  const [date, setDate] = useState(() => getLocalDateStr(0));
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('12:00');
  const [pauseMinutes, setPauseMinutes] = useState(0);
  const [markOperationDone, setMarkOperationDone] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [sessionEntries, setSessionEntries] = useState<SessionEntry[]>([]);

  const selectedOs = useMemo(() => state.workOrders.find((o) => o.id === osId), [state.workOrders, osId]);
  const selectedPart = useMemo(() => selectedOs?.parts.find((p) => p.id === partId), [selectedOs, partId]);

  const activeOperators = useMemo(
    () => [...state.operators].sort((a, b) => (a.status === 'Ativo' ? -1 : 1) - (b.status === 'Ativo' ? -1 : 1) || a.name.localeCompare(b.name)),
    [state.operators]
  );

  const sortedMachines = useMemo(
    () => [...state.machines].sort((a, b) => a.code.localeCompare(b.code)),
    [state.machines]
  );

  // Inicializa ao abrir o modal
  useEffect(() => {
    if (!open) return;
    setError('');
    setSessionEntries([]);
    const defaultOsId = initialOsId || sortedWorkOrders[0]?.id || '';
    setOsId(defaultOsId);
    const os = state.workOrders.find((o) => o.id === defaultOsId);
    const defaultPartId = initialPartId || os?.parts[0]?.id || '';
    setPartId(defaultPartId);
    const part = os?.parts.find((p) => p.id === defaultPartId);
    const defaultOp = initialOperationId
      ? part?.operations.find((op) => op.id === initialOperationId)
      : part?.operations[0];

    if (defaultOp) {
      setOperationId(defaultOp.id);
      setMachineId(defaultOp.machineId || sortedMachines[0]?.id || '');
      setOperatorId(defaultOp.operatorId || os?.responsibleOperatorId || activeOperators[0]?.id || '');
    } else {
      setOperationId('__new__');
      setOperationTypeId(state.operationTypes[0]?.id || '');
      setMachineId(sortedMachines[0]?.id || '');
      setOperatorId(part?.operatorId || os?.responsibleOperatorId || activeOperators[0]?.id || '');
    }
    setDate(getLocalDateStr(0));
    setStartTime('07:00');
    setEndTime('12:00');
    setPauseMinutes(0);
    setMarkOperationDone(false);
    setNotes('');
  }, [open, initialOsId, initialPartId, initialOperationId]);

  const handleOsChange = (nextOsId: string) => {
    setOsId(nextOsId);
    const os = state.workOrders.find((o) => o.id === nextOsId);
    const firstPart = os?.parts[0];
    setPartId(firstPart?.id || '');
    const firstOp = firstPart?.operations[0];
    if (firstOp) {
      setOperationId(firstOp.id);
      if (firstOp.machineId) setMachineId(firstOp.machineId);
      if (firstOp.operatorId) setOperatorId(firstOp.operatorId);
    } else {
      setOperationId('__new__');
      if (!operationTypeId && state.operationTypes[0]?.id) {
        setOperationTypeId(state.operationTypes[0].id);
      }
      if (firstPart?.operatorId) setOperatorId(firstPart.operatorId);
    }
  };

  const handlePartChange = (nextPartId: string) => {
    setPartId(nextPartId);
    const part = selectedOs?.parts.find((p) => p.id === nextPartId);
    const firstOp = part?.operations[0];
    if (firstOp) {
      setOperationId(firstOp.id);
      if (firstOp.machineId) setMachineId(firstOp.machineId);
      if (firstOp.operatorId) setOperatorId(firstOp.operatorId);
    } else {
      setOperationId('__new__');
      if (!operationTypeId && state.operationTypes[0]?.id) {
        setOperationTypeId(state.operationTypes[0].id);
      }
    }
  };

  const handleOperationChange = (nextOpId: string) => {
    setOperationId(nextOpId);
    if (nextOpId !== '__new__') {
      const op = selectedPart?.operations.find((o) => o.id === nextOpId);
      if (op?.machineId) setMachineId(op.machineId);
      if (op?.operatorId) setOperatorId(op.operatorId);
    } else if (!operationTypeId && state.operationTypes[0]?.id) {
      setOperationTypeId(state.operationTypes[0].id);
    }
  };

  const duration = useMemo(
    () => formatDurationPreview(startTime, endTime, pauseMinutes),
    [startTime, endTime, pauseMinutes]
  );

  const submit = (keepOpen: boolean) => {
    setError('');
    const result = addManualTimeLog({
      osId,
      partId,
      operationId,
      operationTypeId: operationId === '__new__' ? operationTypeId : undefined,
      operatorId,
      machineId,
      date,
      startTime,
      endTime,
      pauseMinutes,
      markOperationDone,
      notes,
    });

    if (!result.ok) {
      setError(result.message);
      return;
    }

    if (result.log) {
      const opObj = selectedPart?.operations.find((o) => o.id === operationId);
      const opTypeObj = state.operationTypes.find(
        (t) => t.id === (operationId === '__new__' ? operationTypeId : opObj?.operationTypeId)
      );
      const operatorObj = state.operators.find((o) => o.id === operatorId);
      const machineObj = state.machines.find((m) => m.id === machineId);

      setSessionEntries((prev) => [
        {
          logId: result.log!.id,
          osNumber: selectedOs?.number || 'OS',
          partLabel: selectedPart?.code || selectedPart?.name || 'Peça',
          opLabel: opTypeObj?.name || 'Operação',
          operatorName: operatorObj?.name || '—',
          machineName: machineObj ? `${machineObj.code}` : '—',
          date,
          startTime,
          endTime,
          durationLabel: duration.label,
        },
        ...prev,
      ]);
    }

    if (!keepOpen) {
      onClose();
      return;
    }

    // Modo lançamento em sequência: avança o horário de início para o fim anterior!
    const nextStart = endTime;
    const nextEnd = addMinutesToTime(endTime, 60);
    setStartTime(nextStart);
    if (nextEnd && nextEnd > nextStart) {
      setEndTime(nextEnd);
    }
    setPauseMinutes(0);
    setNotes('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      submit(true);
    }
  };

  const applyPreset = (s: string, e: string, p = 0) => {
    setStartTime(s);
    setEndTime(e);
    setPauseMinutes(p);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Apontamento Manual Rápido"
      subtitle="Lance apontamentos retroativos ou esquecidos diretamente na OP. Use Ctrl+Enter para lançar vários em sequência."
      size="lg"
    >
      <div className="space-y-4" onKeyDown={handleKeyDown}>
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Linha 1: OS + Peça */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-blue-600" /> Ordem de Produção (OS) *
            </label>
            <select
              value={osId}
              onChange={(e) => handleOsChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selecione a OS...</option>
              {sortedWorkOrders.map((os) => (
                <option key={os.id} value={os.id}>
                  {os.number} — {os.toolName} ({os.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Peça / Conjunto *
            </label>
            <select
              value={partId}
              onChange={(e) => handlePartChange(e.target.value)}
              disabled={!selectedOs || selectedOs.parts.length === 0}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            >
              {!selectedOs || selectedOs.parts.length === 0 ? (
                <option value="">OS sem peças cadastradas</option>
              ) : (
                selectedOs.parts.map((part) => (
                  <option key={part.id} value={part.id}>
                    {part.code} — {part.name} (Qtd: {part.quantity})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Linha 2: Operação (existente ou criar nova) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Operação *
            </label>
            <select
              value={operationId}
              onChange={(e) => handleOperationChange(e.target.value)}
              disabled={!selectedPart}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
            >
              {(selectedPart?.operations || []).map((op) => {
                const typeName =
                  state.operationTypes.find((t) => t.id === op.operationTypeId)?.name || 'Operação';
                return (
                  <option key={op.id} value={op.id}>
                    #{op.sequence} {typeName} ({op.status})
                  </option>
                );
              })}
              <option value="__new__">+ Criar nova operação nesta peça</option>
            </select>
          </div>

          {operationId === '__new__' ? (
            <div>
              <label className="block text-xs font-bold text-blue-800 mb-1">
                Tipo da Nova Operação *
              </label>
              <select
                value={operationTypeId}
                onChange={(e) => setOperationTypeId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-blue-50/40 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Selecione o tipo...</option>
                {state.operationTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={markOperationDone}
                  onChange={(e) => setMarkOperationDone(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Marcar esta operação como <span className="text-emerald-700 font-bold">Concluída</span>
              </label>
            </div>
          )}
        </div>

        {/* Linha 3: Operador + Máquina */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
              <User className="w-3.5 h-3.5 text-blue-600" /> Operador *
            </label>
            <select
              value={operatorId}
              onChange={(e) => setOperatorId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selecione o operador...</option>
              {activeOperators.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.name} ({op.badge}){op.status !== 'Ativo' ? ' — Inativo' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Wrench className="w-3.5 h-3.5 text-blue-600" /> Máquina *
            </label>
            <select
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Selecione a máquina...</option>
              {sortedMachines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} — {m.name} ({m.sector})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bloco de Data e Horários com atalhos rápidos */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" /> Data e Horário
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('07:00', '12:00', 0)}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-700 text-[11px] font-semibold text-slate-600"
              >
                Manhã 07–12h
              </button>
              <button
                type="button"
                onClick={() => applyPreset('13:00', '17:00', 0)}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-700 text-[11px] font-semibold text-slate-600"
              >
                Tarde 13–17h
              </button>
              <button
                type="button"
                onClick={() => applyPreset('07:00', '17:00', 60)}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-700 text-[11px] font-semibold text-slate-600"
              >
                Dia todo (-1h)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
            <div className="col-span-2 sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" /> Dia *
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDate(getLocalDateStr(0))}
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    Hoje
                  </button>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setDate(getLocalDateStr(-1))}
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    Ontem
                  </button>
                </div>
              </div>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Início *</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Fim *</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Pausa (min)</label>
              <input
                type="number"
                min={0}
                step={5}
                value={pauseMinutes}
                onChange={(e) => setPauseMinutes(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/80">
            <span className="text-slate-500">Tempo produtivo líquido calculado:</span>
            <span
              className={`font-mono-num font-extrabold px-2.5 py-0.5 rounded-full ${
                duration.valid ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
              }`}
            >
              {duration.label}
            </span>
          </div>
        </div>

        {/* Observação + checkbox quando nova op */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <div className={operationId === '__new__' ? 'md:col-span-2' : 'md:col-span-3'}>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Observação (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Lançamento retroativo, operador esqueceu de bater..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {operationId === '__new__' && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none md:mt-5">
              <input
                type="checkbox"
                checked={markOperationDone}
                onChange={(e) => setMarkOperationDone(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Já marcar como Concluída
            </label>
          )}
        </div>

        {/* Botões de ação */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => submit(false)}
            disabled={!duration.valid}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-sm font-bold disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            Salvar e fechar
          </button>
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={!duration.valid}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm disabled:opacity-50"
          >
            <Zap className="w-4 h-4" />
            Salvar e lançar próximo
          </button>
        </div>

        {/* Mini-histórico da sessão atual */}
        {sessionEntries.length > 0 && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Lançados agora ({sessionEntries.length})
            </p>
            <div className="max-h-32 overflow-y-auto space-y-1.5">
              {sessionEntries.map((entry) => (
                <div
                  key={entry.logId}
                  className="flex items-center justify-between gap-2 bg-white rounded-lg border border-emerald-100 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-bold text-slate-900">{entry.osNumber}</span>
                    <span className="text-slate-400"> · </span>
                    <span className="text-slate-700">{entry.partLabel} / {entry.opLabel}</span>
                    <span className="text-slate-400"> · </span>
                    <span className="text-slate-600">{entry.operatorName} ({entry.machineName})</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num font-semibold text-emerald-700">
                      {entry.date.split('-').reverse().join('/')} {entry.startTime}–{entry.endTime} ({entry.durationLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        deleteTimeLog(entry.logId);
                        setSessionEntries((prev) => prev.filter((item) => item.logId !== entry.logId));
                      }}
                      title="Desfazer este lançamento"
                      className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
