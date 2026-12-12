import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Plus,
  Edit3,
  Trash2,
  Search,
  Clock,
  Fingerprint,
  Briefcase,
  Camera,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Operator } from '../../types';
import { Modal } from '../ui/Modal';
import { formatCurrency } from '../../utils/format';

function resizeImageToDataUrl(file: File, maxDim = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const EMPTY_FORM: Omit<Operator, 'id'> & { id?: string } = {
  name: '',
  badge: '',
  timeclockId: '',
  role: '',
  sector: '',
  shiftId: '',
  contractType: 'CLT',
  admissionDate: new Date().toISOString().slice(0, 10),
  phone: '',
  hourlyRate: 90,
  salaryHourlyRate: 30,
  overtimePercentage: 50,
  imageUrl: '',
  status: 'Ativo',
};

export const HRCollaboratorsTab: React.FC<{
  onOpenTimesheet: (badge: string) => void;
}> = ({ onOpenTimesheet }) => {
  const { state, saveOperator, deleteOperator, addToast } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Ativo' | 'Inativo'>('Todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<Operator, 'id'> & { id?: string }>(EMPTY_FORM);
  const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderEl(document.getElementById('admin-header-actions'));
  }, []);

  const shiftMap = useMemo(() => {
    const m = new Map(state.workShifts.map((s) => [s.id, s]));
    return m;
  }, [state.workShifts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.operators.filter((op) => {
      if (statusFilter !== 'Todos' && op.status !== statusFilter) return false;
      if (!q) return true;
      return (
        op.name.toLowerCase().includes(q) ||
        op.badge.toLowerCase().includes(q) ||
        (op.timeclockId || '').toLowerCase().includes(q) ||
        op.role.toLowerCase().includes(q) ||
        (op.sector || '').toLowerCase().includes(q)
      );
    });
  }, [state.operators, search, statusFilter]);

  const openNew = () => {
    const nextNum = state.operators.length + 1;
    setForm({
      ...EMPTY_FORM,
      badge: `REL-${String(nextNum).padStart(3, '0')}`,
      timeclockId: String(nextNum),
      shiftId: state.workShifts[0]?.id || '',
      sector: state.sectors[0]?.name || '',
    });
    setModalOpen(true);
  };

  const openEdit = (op: Operator) => {
    setForm({
      ...EMPTY_FORM,
      ...op,
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
    } catch {
      addToast({ type: 'error', title: 'Erro ao processar foto' });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.badge.trim()) {
      addToast({ type: 'warning', title: 'Preencha nome e matrícula do colaborador' });
      return;
    }
    saveOperator({
      ...form,
      name: form.name.trim(),
      badge: form.badge.trim(),
      timeclockId: form.timeclockId?.trim() || undefined,
      role: form.role.trim() || 'Operador',
      sector: form.sector?.trim() || undefined,
      shiftId: form.shiftId || undefined,
      hourlyRate: Number(form.hourlyRate) || 85,
      salaryHourlyRate: Number(form.salaryHourlyRate) || 30,
      overtimePercentage: Number(form.overtimePercentage) || 50,
    });
    setModalOpen(false);
  };

  const headerControls = (
    <>
      <div className="relative w-44 sm:w-56">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar colaborador..."
          className="w-full pl-8 pr-2.5 py-1 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <div className="hidden md:inline-flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-semibold">
        {(['Todos', 'Ativo', 'Inativo'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-2 py-1 rounded-lg transition ${
              statusFilter === st
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={openNew}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition"
      >
        <Plus className="w-3.5 h-3.5" />
        Novo Colaborador
      </button>
    </>
  );

  return (
    <div className="space-y-3">
      {headerEl && createPortal(headerControls, headerEl)}

      {/* Cards de colaboradores */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.map((op) => {
          const shift = op.shiftId ? shiftMap.get(op.shiftId) : undefined;
          return (
            <div
              key={op.id}
              className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between gap-3 hover:border-blue-300 transition"
            >
              <div className="flex items-start gap-3">
                {op.imageUrl ? (
                  <img
                    src={op.imageUrl}
                    alt={op.name}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {op.name
                      .split(' ')
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 truncate">{op.name}</h3>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        op.status === 'Ativo'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {op.status === 'Ativo' ? (
                        <CheckCircle2 className="w-2.5 h-2.5" />
                      ) : (
                        <XCircle className="w-2.5 h-2.5" />
                      )}
                      {op.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 truncate">{op.role}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono font-semibold">
                      {op.badge}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-mono font-bold"
                      title="ID no relógio de ponto (EnNo do arquivo AGL_001.TXT)"
                    >
                      <Fingerprint className="w-2.5 h-2.5" />
                      Relógio ID: {op.timeclockId || '—'}
                    </span>
                    {op.contractType && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {op.contractType}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[10px]">Turno Vinculado</span>
                  <span className="font-semibold text-slate-800 flex items-center gap-1 truncate">
                    <Clock className="w-3 h-3 text-blue-500 shrink-0" />
                    <span className="truncate">{shift ? shift.name : 'Sem turno definido'}</span>
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Setor</span>
                  <span className="font-semibold text-slate-800 flex items-center gap-1 truncate">
                    <Briefcase className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{op.sector || 'Geral'}</span>
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Valor/Hora Salário</span>
                  <span className="font-bold text-slate-900">
                    {formatCurrency(op.salaryHourlyRate ?? 30)}/h
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Adicional Extra</span>
                  <span className="font-bold text-amber-700">
                    +{op.overtimePercentage ?? 50}% (
                    {formatCurrency(
                      (op.salaryHourlyRate ?? 30) * (1 + (op.overtimePercentage ?? 50) / 100)
                    )}
                    /h)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onOpenTimesheet(op.badge)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition"
                >
                  Ver Espelho de Ponto →
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(op)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                    title="Editar colaborador"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Remover o colaborador ${op.name}?`)) {
                        deleteOperator(op.id);
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                    title="Excluir colaborador"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">Nenhum colaborador encontrado</p>
            <p className="text-xs text-slate-500 mt-1">
              Cadastre manualmente ou importe o arquivo AGL_001.TXT para vincular automaticamente.
            </p>
          </div>
        )}
      </div>

      {/* Modal de Cadastro/Edição de Colaborador */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Editar Colaborador' : 'Novo Colaborador'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              {form.imageUrl ? (
                <img
                  src={form.imageUrl}
                  alt="Foto"
                  className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                  <Camera className="w-6 h-6" />
                </div>
              )}
              <label className="mt-1 block text-center text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer">
                Alterar foto
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Matrícula *
                </label>
                <input
                  type="text"
                  required
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  placeholder="REL-001"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ID no Relógio (EnNo — AGL_001.TXT)
                </label>
                <input
                  type="text"
                  value={form.timeclockId || ''}
                  onChange={(e) => setForm({ ...form, timeclockId: e.target.value })}
                  placeholder="Ex: 1, 2, 3, 4"
                  className="w-full px-3 py-1.5 text-sm border border-blue-300 bg-blue-50/40 rounded-lg font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cargo / Função
              </label>
              <input
                type="text"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="Ex: Ferramenteiro / Operador CNC"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Setor</label>
              <input
                type="text"
                list="hr-sectors-list"
                value={form.sector || ''}
                onChange={(e) => setForm({ ...form, sector: e.target.value })}
                placeholder="Ex: Usinagem CNC"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <datalist id="hr-sectors-list">
                {state.sectors.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Turno de Trabalho
              </label>
              <select
                value={form.shiftId || ''}
                onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="">Padrão do sistema (8,8h/dia)</option>
                {state.workShifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.dailyHours}h/dia)
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contrato</label>
                <select
                  value={form.contractType || 'CLT'}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contractType: e.target.value as Operator['contractType'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="CLT">CLT</option>
                  <option value="PJ">PJ</option>
                  <option value="Estágio">Estágio</option>
                  <option value="Temporário">Temporário</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as 'Ativo' | 'Inativo' })
                  }
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="Ativo">Ativo</option>
                  <option value="Inativo">Inativo</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Valor/Hora Salário (R$/h)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={form.salaryHourlyRate ?? 30}
                onChange={(e) => setForm({ ...form, salaryHourlyRate: Number(e.target.value) })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  % Hora Extra
                </label>
                <input
                  type="number"
                  step="5"
                  min="0"
                  value={form.overtimePercentage ?? 50}
                  onChange={(e) =>
                    setForm({ ...form, overtimePercentage: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custo/h OS (R$)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={form.hourlyRate}
                  onChange={(e) => setForm({ ...form, hourlyRate: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Data de Admissão
              </label>
              <input
                type="date"
                value={form.admissionDate || ''}
                onChange={(e) => setForm({ ...form, admissionDate: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone</label>
              <input
                type="text"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(11) 99999-0000"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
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
              {form.id ? 'Salvar Alterações' : 'Cadastrar Colaborador'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
