import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  Plus,
  Edit3,
  Trash2,
  RefreshCw,
  Users,
  Check,
  Coffee,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkShift } from '../../types';
import { Modal } from '../ui/Modal';

const WEEK_DAYS = [
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
  { id: 0, label: 'Dom' },
];

const COLOR_STYLES: Record<WorkShift['color'], { badge: string; bar: string }> = {
  blue: { badge: 'bg-blue-50 text-blue-700 border-blue-200', bar: 'bg-blue-600' },
  emerald: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-600' },
  amber: { badge: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'bg-amber-500' },
  violet: { badge: 'bg-violet-50 text-violet-700 border-violet-200', bar: 'bg-violet-600' },
  slate: { badge: 'bg-slate-100 text-slate-700 border-slate-200', bar: 'bg-slate-600' },
};

const EMPTY_SHIFT: Omit<WorkShift, 'id'> & { id?: string } = {
  name: '',
  startTime: '07:00',
  lunchStart: '12:00',
  lunchEnd: '13:00',
  endTime: '17:00',
  dailyHours: 9,
  toleranceMinutes: 10,
  workDays: [1, 2, 3, 4, 5],
  color: 'blue',
  notes: '',
};

export const HRShiftsTab: React.FC = () => {
  const {
    state,
    saveWorkShift,
    deleteWorkShift,
    recalculateTimesheetsWithShifts,
    addToast,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<WorkShift, 'id'> & { id?: string }>(EMPTY_SHIFT);
  const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderEl(document.getElementById('admin-header-actions'));
  }, []);

  const openNew = () => {
    setForm(EMPTY_SHIFT);
    setModalOpen(true);
  };

  const openEdit = (shift: WorkShift) => {
    setForm({ ...EMPTY_SHIFT, ...shift });
    setModalOpen(true);
  };

  const toggleDay = (dayId: number) => {
    setForm((prev) => {
      const exists = prev.workDays.includes(dayId);
      const next = exists
        ? prev.workDays.filter((d) => d !== dayId)
        : [...prev.workDays, dayId];
      return { ...prev, workDays: next };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      addToast({ type: 'warning', title: 'Informe o nome do turno' });
      return;
    }
    saveWorkShift({
      ...form,
      name: form.name.trim(),
      dailyHours: Number(form.dailyHours) || 8,
      toleranceMinutes: Number(form.toleranceMinutes) || 10,
    });
    setModalOpen(false);
  };

  const headerControls = (
    <>
      {state.timesheetRecords.length > 0 && (
        <button
          type="button"
          onClick={recalculateTimesheetsWithShifts}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition"
          title="Reaplica as regras de todos os turnos sobre os registros já importados"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Recalcular Ponto</span>
        </button>
      )}
      <button
        type="button"
        onClick={openNew}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition"
      >
        <Plus className="w-3.5 h-3.5" />
        Novo Turno
      </button>
    </>
  );

  return (
    <div className="space-y-3">
      {headerEl && createPortal(headerControls, headerEl)}

      {/* Grid de Turnos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {state.workShifts.map((shift) => {
          const style = COLOR_STYLES[shift.color] || COLOR_STYLES.blue;
          const assignedOps = state.operators.filter((o) => o.shiftId === shift.id);
          return (
            <div
              key={shift.id}
              className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col justify-between"
            >
              <div className={`h-1.5 w-full ${style.bar}`} />
              <div className="p-3.5 space-y-3 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{shift.name}</h3>
                    {shift.notes && <p className="text-[11px] text-slate-500 mt-0.5">{shift.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(shift)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                      title="Editar turno"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remover o turno "${shift.name}"?`)) {
                          deleteWorkShift(shift.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                      title="Excluir turno"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Horários */}
                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Entrada / Saída</span>
                    <span className="text-xs font-bold text-slate-900 font-mono">
                      {shift.startTime} — {shift.endTime}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                      <Coffee className="w-2.5 h-2.5" /> Almoço
                    </span>
                    <span className="text-xs font-bold text-slate-800 font-mono">
                      {shift.lunchStart && shift.lunchEnd
                        ? `${shift.lunchStart} - ${shift.lunchEnd}`
                        : 'Contínuo'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                      <ShieldCheck className="w-2.5 h-2.5" /> Meta / Tol.
                    </span>
                    <span className="text-xs font-bold text-blue-700">
                      {shift.dailyHours}h · ±{shift.toleranceMinutes}m
                    </span>
                  </div>
                </div>

                {/* Dias da semana */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {WEEK_DAYS.map((d) => {
                      const active = shift.workDays.includes(d.id);
                      return (
                        <span
                          key={d.id}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            active
                              ? style.badge
                              : 'bg-slate-50 text-slate-300 border-slate-100'
                          }`}
                        >
                          {d.label}
                        </span>
                      );
                    })}
                  </div>

                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {assignedOps.length} colaborador(es)
                  </span>
                </div>

                {assignedOps.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-100">
                    {assignedOps.map((op) => (
                      <span
                        key={op.id}
                        className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold"
                      >
                        {op.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {state.workShifts.length === 0 && (
          <div className="col-span-full bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">Nenhum turno cadastrado</p>
          </div>
        )}
      </div>

      {/* Modal de Turno */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Editar Turno' : 'Novo Turno de Trabalho'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nome do Turno *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex: 1º Turno Comercial (07:00 - 17:00)"
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Entrada</label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Início Almoço
              </label>
              <input
                type="time"
                value={form.lunchStart || ''}
                onChange={(e) => setForm({ ...form, lunchStart: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fim Almoço</label>
              <input
                type="time"
                value={form.lunchEnd || ''}
                onChange={(e) => setForm({ ...form, lunchEnd: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Saída</label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Carga Diária (horas)
              </label>
              <input
                type="number"
                step="0.25"
                min="1"
                max="24"
                value={form.dailyHours}
                onChange={(e) => setForm({ ...form, dailyHours: Number(e.target.value) })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tolerância CLT (min)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="60"
                value={form.toleranceMinutes}
                onChange={(e) => setForm({ ...form, toleranceMinutes: Number(e.target.value) })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cor</label>
              <select
                value={form.color}
                onChange={(e) =>
                  setForm({ ...form, color: e.target.value as WorkShift['color'] })
                }
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
              >
                <option value="blue">Azul</option>
                <option value="emerald">Verde</option>
                <option value="amber">Âmbar</option>
                <option value="violet">Roxo</option>
                <option value="slate">Cinza</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Dias da Semana
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WEEK_DAYS.map((d) => {
                const active = form.workDays.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Observações</label>
            <input
              type="text"
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ex: Escala padrão de produção"
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
            >
              {form.id ? 'Salvar Turno' : 'Criar Turno'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
