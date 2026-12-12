import React, { useState } from 'react';
import {
  Building2,
  Users,
  Cpu,
  Wrench,
  Plus,
  Edit3,
  Trash2,
  Camera,
  Phone,
  Mail,
  X,
  QrCode,
  PauseCircle,
  Truck,
  LayoutGrid,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Client,
  Machine,
  OperationType,
  Operator,
  PauseReason,
  Sector,
  Supplier,
} from '../../types';
import { MachineStatusBadge } from '../../components/ui/Badges';
import { Modal } from '../../components/ui/Modal';
import { MachineQRPrintModal } from '../../components/print/MachineQRPrintModal';
import { formatCurrency } from '../../utils/format';
import { resizeImageToDataUrl } from '../../utils/imageUpload';

type TabId =
  | 'maquinas'
  | 'operadores'
  | 'motivos'
  | 'clientes'
  | 'fornecedores'
  | 'setores'
  | 'operacoes';

export const CadastrosPage: React.FC = () => {
  const {
    state,
    saveClient,
    deleteClient,
    saveOperator,
    deleteOperator,
    saveMachine,
    deleteMachine,
    saveOperationType,
    deleteOperationType,
    savePauseReason,
    deletePauseReason,
    saveSupplier,
    deleteSupplier,
    saveSector,
    deleteSector,
    addToast,
  } = useApp();

  const [tab, setTab] = useState<TabId>('maquinas');
  const [modalOpen, setModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrInitialIds, setQrInitialIds] = useState<string[] | undefined>(undefined);

  const [clientForm, setClientForm] = useState<Omit<Client, 'id'> & { id?: string }>({
    name: '',
    document: '',
    phone: '',
    email: '',
    notes: '',
  });
  const [opForm, setOpForm] = useState<Omit<Operator, 'id'> & { id?: string }>({
    name: '',
    badge: '',
    role: '',
    hourlyRate: 85,
    salaryHourlyRate: 30,
    overtimePercentage: 50,
    imageUrl: '',
    status: 'Ativo',
  });
  const [machineForm, setMachineForm] = useState<Omit<Machine, 'id'> & { id?: string }>({
    code: '',
    name: '',
    type: 'Fresadora CNC',
    sector: state.sectors[0]?.name || 'Usinagem CNC',
    hourlyRate: 0,
    imageUrl: '',
    status: 'Disponível',
  });
  const [opTypeForm, setOpTypeForm] = useState<Omit<OperationType, 'id'> & { id?: string }>({
    name: '',
    description: '',
    defaultMinutes: 120,
    machineIds: [],
  });
  const [pauseForm, setPauseForm] = useState<Omit<PauseReason, 'id'> & { id?: string }>({
    name: '',
    category: 'Não Programada',
    color: 'amber',
    active: true,
  });
  const [supplierForm, setSupplierForm] = useState<Omit<Supplier, 'id'> & { id?: string }>({
    name: '',
    document: '',
    phone: '',
    email: '',
    category: 'Aços e Metais',
    notes: '',
  });
  const [sectorForm, setSectorForm] = useState<Omit<Sector, 'id'> & { id?: string }>({
    name: '',
    description: '',
  });

  const openNew = () => {
    if (tab === 'clientes') {
      setClientForm({ name: '', document: '', phone: '', email: '', notes: '' });
    } else if (tab === 'operadores') {
      setOpForm({
        name: '',
        badge: '',
        role: '',
        hourlyRate: 85,
        salaryHourlyRate: 30,
        overtimePercentage: 50,
        imageUrl: '',
        status: 'Ativo',
      });
    } else if (tab === 'maquinas') {
      setMachineForm({
        code: '',
        name: '',
        type: 'Fresadora CNC',
        sector: state.sectors[0]?.name || 'Usinagem CNC',
        hourlyRate: 0,
        imageUrl: '',
        status: 'Disponível',
      });
    } else if (tab === 'motivos') {
      setPauseForm({ name: '', category: 'Não Programada', color: 'amber', active: true });
    } else if (tab === 'fornecedores') {
      setSupplierForm({
        name: '',
        document: '',
        phone: '',
        email: '',
        category: 'Aços e Metais',
        notes: '',
      });
    } else if (tab === 'setores') {
      setSectorForm({ name: '', description: '' });
    } else {
      setOpTypeForm({ name: '', description: '', defaultMinutes: 120, machineIds: [] });
    }
    setModalOpen(true);
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'machine' | 'operator'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 480, 0.82);
      if (target === 'machine') {
        setMachineForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      } else {
        setOpForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      }
      addToast({ type: 'success', title: 'Imagem carregada com sucesso' });
    } catch {
      addToast({ type: 'error', title: 'Não foi possível processar a imagem' });
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'clientes') {
      if (!clientForm.name.trim()) return;
      saveClient(clientForm);
    } else if (tab === 'operadores') {
      if (!opForm.name.trim()) return;
      saveOperator({ ...opForm, imageUrl: opForm.imageUrl || undefined });
    } else if (tab === 'maquinas') {
      if (!machineForm.name.trim()) return;
      saveMachine({ ...machineForm, imageUrl: machineForm.imageUrl || undefined });
    } else if (tab === 'motivos') {
      if (!pauseForm.name.trim()) return;
      savePauseReason(pauseForm);
    } else if (tab === 'fornecedores') {
      if (!supplierForm.name.trim()) return;
      saveSupplier(supplierForm);
    } else if (tab === 'setores') {
      if (!sectorForm.name.trim()) return;
      saveSector(sectorForm);
    } else {
      if (!opTypeForm.name.trim()) return;
      saveOperationType(opTypeForm);
    }
    setModalOpen(false);
  };

  const openPrintQR = (ids?: string[]) => {
    setQrInitialIds(ids);
    setQrModalOpen(true);
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode; count: number }[] = [
    { id: 'maquinas', label: 'Máquinas', icon: <Cpu className="w-3.5 h-3.5" />, count: state.machines.length },
    { id: 'operadores', label: 'Operadores', icon: <Users className="w-3.5 h-3.5" />, count: state.operators.length },
    { id: 'motivos', label: 'Motivos de Parada', icon: <PauseCircle className="w-3.5 h-3.5" />, count: state.pauseReasons.length },
    { id: 'clientes', label: 'Clientes', icon: <Building2 className="w-3.5 h-3.5" />, count: state.clients.length },
    { id: 'fornecedores', label: 'Fornecedores', icon: <Truck className="w-3.5 h-3.5" />, count: state.suppliers.length },
    { id: 'setores', label: 'Setores', icon: <LayoutGrid className="w-3.5 h-3.5" />, count: state.sectors.length },
    { id: 'operacoes', label: 'Operações', icon: <Wrench className="w-3.5 h-3.5" />, count: state.operationTypes.length },
  ];

  return (
    <div className="space-y-3">
      {/* Barra de Abas + Ações Rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-[#0b192c] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {t.icon}
              {t.label}
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-num ${
                  tab === t.id ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {tab === 'maquinas' && (
            <button
              onClick={() => openPrintQR(undefined)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0b192c] hover:bg-slate-800 text-white text-xs font-bold shadow-xs"
            >
              <QrCode className="w-3.5 h-3.5 text-sky-400" />
              Imprimir QR Codes (A4)
            </button>
          )}
          <button
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo Registro
          </button>
        </div>
      </div>

      {/* ABA MÁQUINAS — CARDS VISUAIS COM FOTO + QR CODE */}
      {tab === 'maquinas' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {state.machines.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-sm transition-all flex flex-col"
            >
              <div className="h-28 bg-gradient-to-br from-slate-100 to-blue-50 relative flex items-center justify-center overflow-hidden border-b border-slate-200">
                {m.imageUrl ? (
                  <img src={m.imageUrl} alt={m.name} className="w-full h-full object-cover" />
                ) : (
                  <Cpu className="w-9 h-9 text-blue-900/25" />
                )}
                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-[#0b192c]/90 text-white text-[10px] font-extrabold font-mono-num">
                  {m.code}
                </span>
                <div className="absolute top-1.5 right-1.5 scale-90 origin-top-right">
                  <MachineStatusBadge status={m.status} />
                </div>
              </div>

              <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-xs leading-snug line-clamp-2">
                    {m.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {m.type} • {m.sector}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100">
                  <button
                    onClick={() => openPrintQR([m.id])}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-600 text-blue-800 hover:text-white text-[11px] font-bold transition-colors"
                    title="Gerar etiqueta QR Code vertical ou horizontal"
                  >
                    <QrCode className="w-3 h-3" />
                    QR Tag
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setMachineForm({ ...m, imageUrl: m.imageUrl || '' });
                        setModalOpen(true);
                      }}
                      className="p-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      title="Editar / Foto"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteMachine(m.id)}
                      className="p-1 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ABA OPERADORES — CARDS VISUAIS COM FOTO */}
      {tab === 'operadores' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {state.operators.map((op) => {
            const salRate = op.salaryHourlyRate ?? 30;
            const otPct = op.overtimePercentage ?? 50;
            const initials = op.name
              .split(' ')
              .slice(0, 2)
              .map((n) => n[0])
              .join('');

            return (
              <div
                key={op.id}
                className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-gradient-to-br from-[#0b192c] to-blue-700 text-white flex items-center justify-center text-sm font-extrabold shrink-0 border border-slate-200">
                    {op.imageUrl ? (
                      <img src={op.imageUrl} alt={op.name} className="w-full h-full object-cover" />
                    ) : (
                      initials
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono-num font-bold text-blue-800 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                        {op.badge}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                          op.status === 'Ativo'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {op.status}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm mt-1 truncate">{op.name}</h3>
                    <p className="text-[11px] text-slate-500 truncate">{op.role}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 bg-slate-50 rounded-lg p-2 border border-slate-200/80 text-center">
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Salário/h</div>
                    <div className="text-xs font-extrabold text-emerald-700 font-mono-num">
                      {formatCurrency(salRate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">H. Extra</div>
                    <div className="text-xs font-extrabold text-blue-700 font-mono-num">
                      +{otPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Custo OS</div>
                    <div className="text-xs font-extrabold text-slate-800 font-mono-num">
                      {formatCurrency(op.hourlyRate)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setOpForm({
                        ...op,
                        salaryHourlyRate: op.salaryHourlyRate ?? 30,
                        overtimePercentage: op.overtimePercentage ?? 50,
                        imageUrl: op.imageUrl || '',
                      });
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white text-[11px] font-bold transition-colors"
                  >
                    <Edit3 className="w-3 h-3" />
                    Editar / Foto
                  </button>
                  <button
                    onClick={() => deleteOperator(op.id)}
                    className="p-1 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Excluir"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ABA MOTIVOS DE PARADA */}
      {tab === 'motivos' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {state.pauseReasons.map((pr) => {
            const colorMap: Record<PauseReason['color'], string> = {
              amber: 'border-t-amber-500 bg-amber-50/40',
              red: 'border-t-red-500 bg-red-50/40',
              blue: 'border-t-blue-500 bg-blue-50/40',
              emerald: 'border-t-emerald-500 bg-emerald-50/40',
              slate: 'border-t-slate-500 bg-slate-50',
            };
            return (
              <div
                key={pr.id}
                className={`bg-white rounded-xl border border-slate-200 border-t-[3px] ${colorMap[pr.color]} p-3 shadow-2xs flex flex-col justify-between gap-2.5`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        pr.category === 'Não Programada'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {pr.category}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        pr.active ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {pr.active ? 'Ativo no Tablet' : 'Inativo'}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm mt-2">{pr.name}</h3>
                </div>

                <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-200/70">
                  <button
                    onClick={() => {
                      setPauseForm(pr);
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-blue-600 text-slate-700 hover:text-white border border-slate-200 text-[11px] font-bold transition-colors"
                  >
                    <Edit3 className="w-3 h-3" /> Editar
                  </button>
                  <button
                    onClick={() => deletePauseReason(pr.id)}
                    className="p-1 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ABA CLIENTES */}
      {tab === 'clientes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {state.clients.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Building2 className="w-4 h-4 text-blue-700 shrink-0" />
                  <span className="text-[10px] font-mono-num text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                    {c.document}
                  </span>
                </div>
                <h3 className="font-extrabold text-slate-900 text-xs">{c.name}</h3>
                <div className="space-y-0.5 text-[11px] text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-slate-400" /> {c.phone}
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Mail className="w-3 h-3 text-slate-400" /> {c.email}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-100">
                <button
                  onClick={() => {
                    setClientForm(c);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white text-[11px] font-bold transition-colors"
                >
                  <Edit3 className="w-3 h-3" /> Editar
                </button>
                <button
                  onClick={() => deleteClient(c.id)}
                  className="p-1 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ABA FORNECEDORES */}
      {tab === 'fornecedores' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {state.suppliers.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 text-[10px] font-bold">
                    {s.category}
                  </span>
                  {s.document && (
                    <span className="text-[10px] font-mono-num text-slate-400">{s.document}</span>
                  )}
                </div>
                <h3 className="font-extrabold text-slate-900 text-xs">{s.name}</h3>
                <div className="space-y-0.5 text-[11px] text-slate-600">
                  {s.phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-slate-400" /> {s.phone}
                    </div>
                  )}
                  {s.email && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3 h-3 text-slate-400" /> {s.email}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-100">
                <button
                  onClick={() => {
                    setSupplierForm(s);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white text-[11px] font-bold transition-colors"
                >
                  <Edit3 className="w-3 h-3" /> Editar
                </button>
                <button
                  onClick={() => deleteSupplier(s.id)}
                  className="p-1 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ABA SETORES */}
      {tab === 'setores' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {state.sectors.map((sec) => {
            const machinesInSector = state.machines.filter((m) => m.sector === sec.name).length;
            return (
              <div
                key={sec.id}
                className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <LayoutGrid className="w-4 h-4 text-blue-700" />
                    <span className="text-[10px] font-mono-num font-bold bg-blue-50 text-blue-800 px-2 py-0.5 rounded-full">
                      {machinesInSector} máq.
                    </span>
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-sm mt-1.5">{sec.name}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">{sec.description || '—'}</p>
                </div>

                <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setSectorForm(sec);
                      setModalOpen(true);
                    }}
                    className="p-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteSector(sec.id)}
                    className="p-1 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ABA TIPOS DE OPERAÇÃO */}
      {tab === 'operacoes' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {state.operationTypes.map((ot) => (
            <div
              key={ot.id}
              className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Wrench className="w-4 h-4 text-blue-700" />
                  <span className="text-[11px] font-mono-num font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                    {ot.defaultMinutes || 0} min
                  </span>
                </div>
                <h3 className="font-extrabold text-slate-900 text-sm mt-1.5">{ot.name}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{ot.description || '—'}</p>
              </div>
              <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-100">
                <button
                  onClick={() => {
                    setOpTypeForm(ot);
                    setModalOpen(true);
                  }}
                  className="p-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => deleteOperationType(ot.id)}
                  className="p-1 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL GENÉRICO DE CADASTRO */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          tab === 'clientes'
            ? clientForm.id ? 'Editar Cliente' : 'Novo Cliente'
            : tab === 'operadores'
            ? opForm.id ? 'Editar Operador' : 'Novo Operador'
            : tab === 'maquinas'
            ? machineForm.id ? 'Editar Máquina' : 'Nova Máquina'
            : tab === 'motivos'
            ? pauseForm.id ? 'Editar Motivo de Parada' : 'Novo Motivo de Parada'
            : tab === 'fornecedores'
            ? supplierForm.id ? 'Editar Fornecedor' : 'Novo Fornecedor'
            : tab === 'setores'
            ? sectorForm.id ? 'Editar Setor' : 'Novo Setor'
            : opTypeForm.id ? 'Editar Operação' : 'Nova Operação'
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="cad-form"
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Salvar
            </button>
          </>
        }
      >
        <form id="cad-form" onSubmit={handleSubmit} className="space-y-3.5">
          {tab === 'motivos' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome do Motivo de Parada *
                </label>
                <input
                  required
                  value={pauseForm.name}
                  onChange={(e) => setPauseForm({ ...pauseForm, name: e.target.value })}
                  placeholder="Ex.: Falta de energia / Troca de pastilha / Setup"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Classificação</label>
                  <select
                    value={pauseForm.category}
                    onChange={(e) =>
                      setPauseForm({
                        ...pauseForm,
                        category: e.target.value as PauseReason['category'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Programada">Parada Programada</option>
                    <option value="Não Programada">Não Programada (Perda)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Cor no Tablet</label>
                  <select
                    value={pauseForm.color}
                    onChange={(e) =>
                      setPauseForm({
                        ...pauseForm,
                        color: e.target.value as PauseReason['color'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="amber">Laranja (Alerta)</option>
                    <option value="red">Vermelho (Crítico)</option>
                    <option value="blue">Azul (Normal)</option>
                    <option value="emerald">Verde (Qualidade)</option>
                    <option value="slate">Cinza (Turno)</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pauseForm.active}
                  onChange={(e) => setPauseForm({ ...pauseForm, active: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600"
                />
                Exibir este motivo como botão rápido no tablet do colaborador
              </label>
            </>
          )}

          {tab === 'fornecedores' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Razão Social / Nome *</label>
                <input
                  required
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Categoria</label>
                  <input
                    value={supplierForm.category}
                    onChange={(e) => setSupplierForm({ ...supplierForm, category: e.target.value })}
                    placeholder="Aços, Ferramentas, Têmpera..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">CNPJ</label>
                  <input
                    value={supplierForm.document || ''}
                    onChange={(e) => setSupplierForm({ ...supplierForm, document: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Telefone / WhatsApp</label>
                  <input
                    value={supplierForm.phone || ''}
                    onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={supplierForm.email || ''}
                    onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'setores' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nome do Setor *</label>
                <input
                  required
                  value={sectorForm.name}
                  onChange={(e) => setSectorForm({ ...sectorForm, name: e.target.value })}
                  placeholder="Ex.: Usinagem CNC / Polimento"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Descrição</label>
                <input
                  value={sectorForm.description || ''}
                  onChange={(e) => setSectorForm({ ...sectorForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </>
          )}

          {tab === 'clientes' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Razão Social / Nome *</label>
                <input
                  required
                  value={clientForm.name}
                  onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">CNPJ / CPF</label>
                  <input
                    value={clientForm.document}
                    onChange={(e) => setClientForm({ ...clientForm, document: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Telefone</label>
                  <input
                    value={clientForm.phone}
                    onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">E-mail</label>
                <input
                  type="email"
                  value={clientForm.email}
                  onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Observações</label>
                <input
                  value={clientForm.notes || ''}
                  onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </>
          )}

          {tab === 'operadores' && (
            <>
              <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-200 flex items-center justify-center shrink-0 border border-slate-300">
                  {opForm.imageUrl ? (
                    <img src={opForm.imageUrl} alt="Foto" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">Foto do Operador</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      Escolher Foto
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'operator')}
                        className="hidden"
                      />
                    </label>
                    {opForm.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setOpForm({ ...opForm, imageUrl: '' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold"
                      >
                        <X className="w-3.5 h-3.5" /> Remover
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nome Completo *</label>
                <input
                  required
                  value={opForm.name}
                  onChange={(e) => setOpForm({ ...opForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Matrícula *</label>
                  <input
                    required
                    value={opForm.badge}
                    onChange={(e) => setOpForm({ ...opForm, badge: e.target.value })}
                    placeholder="MAT-0107"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Função</label>
                  <input
                    value={opForm.role}
                    onChange={(e) => setOpForm({ ...opForm, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                <div className="text-[11px] font-bold uppercase text-emerald-800">
                  Remuneração e Espelho de Ponto
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Valor/Hora (R$)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={opForm.salaryHourlyRate ?? 30}
                      onChange={(e) =>
                        setOpForm({ ...opForm, salaryHourlyRate: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-sm font-mono-num font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      % Hora Extra
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="200"
                      step="5"
                      value={opForm.overtimePercentage ?? 50}
                      onChange={(e) =>
                        setOpForm({ ...opForm, overtimePercentage: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-sm font-mono-num font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Custo/Hora OS (R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={opForm.hourlyRate}
                    onChange={(e) => setOpForm({ ...opForm, hourlyRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={opForm.status}
                    onChange={(e) => setOpForm({ ...opForm, status: e.target.value as 'Ativo' | 'Inativo' })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {tab === 'maquinas' && (
            <>
              <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-24 h-16 rounded-xl overflow-hidden bg-slate-200 flex items-center justify-center shrink-0 border border-slate-300">
                  {machineForm.imageUrl ? (
                    <img
                      src={machineForm.imageUrl}
                      alt="Máquina"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">Imagem da Máquina</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      Escolher Foto
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'machine')}
                        className="hidden"
                      />
                    </label>
                    {machineForm.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setMachineForm({ ...machineForm, imageUrl: '' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold"
                      >
                        <X className="w-3.5 h-3.5" /> Remover
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Código *</label>
                  <input
                    required
                    value={machineForm.code}
                    onChange={(e) => setMachineForm({ ...machineForm, code: e.target.value })}
                    placeholder="CNC-03"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={machineForm.status}
                    onChange={(e) =>
                      setMachineForm({ ...machineForm, status: e.target.value as Machine['status'] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Disponível">Disponível</option>
                    <option value="Em uso">Em uso</option>
                    <option value="Manutenção">Manutenção</option>
                    <option value="Inativa">Inativa</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nome da Máquina *</label>
                <input
                  required
                  value={machineForm.name}
                  onChange={(e) => setMachineForm({ ...machineForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tipo</label>
                  <input
                    value={machineForm.type}
                    onChange={(e) => setMachineForm({ ...machineForm, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Setor</label>
                  <select
                    value={machineForm.sector}
                    onChange={(e) => setMachineForm({ ...machineForm, sector: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {state.sectors.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Custo/hora da máquina</label>
                <div className="relative"><span className="absolute left-3 top-2 text-xs text-slate-400">R$</span><input type="number" min="0" step="0.01" value={machineForm.hourlyRate ?? 0} onChange={(e) => setMachineForm({ ...machineForm, hourlyRate: Number(e.target.value) || 0 })} className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num" placeholder="0,00" /></div>
                <p className="text-[10px] text-slate-400 mt-1">Usado para calcular o custo de produção por hora.</p>
              </div>
            </>
          )}

          {tab === 'operacoes' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nome da Operação *</label>
                <input
                  required
                  value={opTypeForm.name}
                  onChange={(e) => setOpTypeForm({ ...opTypeForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Descrição</label>
                <input
                  value={opTypeForm.description || ''}
                  onChange={(e) => setOpTypeForm({ ...opTypeForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tempo Padrão (min)</label>
                <input
                  type="number"
                  min="5"
                  step="5"
                  value={opTypeForm.defaultMinutes || 60}
                  onChange={(e) =>
                    setOpTypeForm({ ...opTypeForm, defaultMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Máquinas compatíveis</label>
                <p className="text-[11px] text-slate-500 mb-2">Se nenhuma for marcada, todas ficam disponíveis.</p>
                <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto">
                  {state.machines.filter((m) => m.status !== 'Inativa').map((machine) => {
                    const selected = (opTypeForm.machineIds || []).includes(machine.id);
                    return <button key={machine.id} type="button" onClick={() => setOpTypeForm({ ...opTypeForm, machineIds: selected ? (opTypeForm.machineIds || []).filter((id) => id !== machine.id) : [...(opTypeForm.machineIds || []), machine.id] })} className={`p-2 rounded-lg border text-left text-xs font-bold ${selected ? 'bg-blue-50 border-blue-500 text-blue-800' : 'border-slate-200 text-slate-600'}`} aria-pressed={selected}>{selected ? '✓ ' : ''}{machine.code} · {machine.name}</button>;
                  })}
                </div>
              </div>
            </>
          )}
        </form>
      </Modal>

      <MachineQRPrintModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        initialMachineIds={qrInitialIds}
      />
    </div>
  );
};
