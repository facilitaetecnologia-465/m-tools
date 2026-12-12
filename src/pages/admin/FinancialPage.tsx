import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Search,
  Trash2,
  Edit3,
  List,
  PlusCircle,
  MinusCircle,
  RotateCcw,
  Factory,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FinancialCategory,
  FinancialEntry,
  FinancialEntryType,
  FinancialStatus,
} from '../../types';
import {
  FINANCIAL_GROUPS,
  FinancialGroupId,
  getCategoriesByType,
  getCategoryMeta,
} from '../../constants/financialCategories';
import {
  formatCurrency,
  formatDate,
} from '../../utils/format';
import { FinancialStatusBadge } from '../../components/ui/Badges';
import { Modal } from '../../components/ui/Modal';

import { buildFinancialAnalytics } from '../../components/financial/financialAnalytics';
import { FinancialOverview, FinancialProfitability, FinanceTab } from '../../components/financial/FinancialInsights';

export const FinancialPage: React.FC = () => {
  const {
    state,
    matchesDateFilter,
    addFinancialEntry,
    updateFinancialEntry,
    deleteFinancialEntry,
    setDefaultHourlyRate,
  } = useApp();

  const [activeTab, setActiveTab] = useState<FinanceTab>('overview');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'Todos' | FinancialEntryType>('Todos');
  const [groupFilter, setGroupFilter] = useState<'Todos' | FinancialGroupId>('Todos');
  const [statusFilter, setStatusFilter] = useState<'Todos' | FinancialStatus>('Todos');
  const [catFilter, setCatFilter] = useState<string>('Todas');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialEntry | null>(null);

  const today = new Date().toLocaleDateString('sv-SE');
  const analytics = useMemo(() => buildFinancialAnalytics(state, d => matchesDateFilter(d), today), [state, matchesDateFilter, today]);
  const [allDates, setAllDates] = useState(false);
  const navigateFinance = (tab: FinanceTab, status?: 'Pago' | 'Pendente' | 'Atrasado', type?: FinancialEntryType, wholePortfolio = false) => {
    setActiveTab(tab); clearFilters(); setAllDates(wholePortfolio);
    if (status) setStatusFilter(status);
    if (type) setTypeFilter(type);
  };

  const [form, setForm] = useState<Omit<FinancialEntry, 'id'>>({
    type: 'Saída',
    description: '',
    category: 'Matéria-prima',
    supplierOrClient: '',
    amount: 0,
    date: today,
    dueDate: today,
    paymentMethod: 'Transferência Bancária',
    status: 'Pago',
    osId: '',
    notes: '',
  });

  const periodEntries = useMemo(
    () => state.financialEntries.filter((f) => matchesDateFilter(f.date)),
    [state.financialEntries, matchesDateFilter]
  );

const filteredEntries = useMemo(() => {
  const q = search.trim().toLowerCase();
  return (allDates ? state.financialEntries : periodEntries)
    .filter((f) => {
      if (typeFilter !== 'Todos' && f.type !== typeFilter) return false;
      if (groupFilter !== 'Todos' && getCategoryMeta(f.category).group !== groupFilter)
        return false;
      const overdue = f.status !== 'Pago' && (f.dueDate < today || f.status === 'Atrasado');
      if (statusFilter === 'Atrasado' && !overdue) return false;
      if (statusFilter === 'Pendente' && f.status === 'Pago') return false;
      if (statusFilter === 'Pago' && f.status !== 'Pago') return false;
      if (catFilter !== 'Todas' && f.category !== catFilter) return false;
      if (q) {
        const osNum = state.workOrders.find((o) => o.id === f.osId)?.number.toLowerCase() || '';
        const match =
          f.description.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          (f.supplierOrClient || '').toLowerCase().includes(q) ||
          osNum.includes(q);
        if (!match) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  }, [periodEntries, state.financialEntries, state.workOrders, search, typeFilter, groupFilter, statusFilter, catFilter, allDates, today]);

const openNewModal = (defaultType: FinancialEntryType) => {
  setEditing(null);
  setForm({
    type: defaultType,
    description: '',
    category: defaultType === 'Entrada' ? 'Fabricação de ferramentas' : 'Matéria-prima',
    supplierOrClient: '',
    amount: 0,
    date: today,
    dueDate: today,
    paymentMethod: defaultType === 'Entrada' ? 'Transferência Bancária' : 'Boleto Bancário',
    status: 'Pago',
    osId: '',
    notes: '',
  });
  setModalOpen(true);
};

const openEditModal = (entry: FinancialEntry) => {
  setEditing(entry);
  setForm({
    type: entry.type,
    description: entry.description,
    category: entry.category,
    supplierOrClient: entry.supplierOrClient || '',
    amount: entry.amount,
    date: entry.date,
    dueDate: entry.dueDate,
    paymentMethod: entry.paymentMethod,
    status: entry.status,
    osId: entry.osId || '',
    notes: entry.notes || '',
  });
  setModalOpen(true);
};

const handleTypeChangeInModal = (nextType: FinancialEntryType) => {
  const validCats = getCategoriesByType(nextType);
  const keepCat = validCats.some((c) => c.name === form.category);
  setForm({
    ...form,
    type: nextType,
    category: keepCat ? form.category : validCats[0].name,
  });
};

const handleSave = (e: React.FormEvent) => {
  e.preventDefault();
  if (!form.description.trim() || form.amount <= 0) return;
  const payload = {
    ...form,
    supplierOrClient: form.supplierOrClient?.trim() || undefined,
    osId: form.osId || undefined,
    notes: form.notes?.trim() || undefined,
  };
  if (editing) {
    updateFinancialEntry({ ...payload, id: editing.id });
  } else {
    addFinancialEntry(payload);
  }
  setModalOpen(false);
};

const clearFilters = () => {
  setSearch('');
  setTypeFilter('Todos');
  setGroupFilter('Todos');
  setStatusFilter('Todos');
  setCatFilter('Todas');
};

return (
  <div className="space-y-3">
    {/* Ações rápidas Entrada / Saída */}
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => openNewModal('Entrada')}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Nova Entrada
        </button>
        <button
          onClick={() => openNewModal('Saída')}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm transition-colors"
        >
          <MinusCircle className="w-4 h-4" />
          Nova Saída
        </button>
      </div>
    </div>

    <nav aria-label="Módulos financeiros" className="flex gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
      {([{id:'overview',label:'Visão geral',icon:TrendingUp},{id:'por-os',label:'Custos por OS',icon:Factory},{id:'clients',label:'Resultados por cliente',icon:Users},{id:'lancamentos',label:'Movimentações',icon:List}] as const).map(tab=><button key={tab.id} onClick={()=>setActiveTab(tab.id)} aria-current={activeTab===tab.id?'page':undefined} className={`flex items-center justify-center flex-1 gap-2 px-4 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${activeTab===tab.id?'bg-white shadow-sm text-blue-700':'text-slate-500 hover:text-slate-900'}`}><tab.icon size={16}/>{tab.label}</button>)}
    </nav>
    {activeTab === 'overview' && <FinancialOverview data={analytics} onNavigate={navigateFinance}/>}
    {(activeTab === 'por-os' || activeTab === 'clients') && <FinancialProfitability key={activeTab} data={analytics} mode={activeTab==='por-os'?'orders':'clients'}/>}
    {activeTab === 'por-os' && <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-xl p-3 text-xs"><label htmlFor="default-finance-rate" className="font-bold text-slate-600">Custo/hora padrão da oficina (R$)</label><input id="default-finance-rate" type="number" min="0" step="1" value={state.defaultHourlyRate} onChange={e=>setDefaultHourlyRate(Math.max(0,Number(e.target.value)))} className="w-24 rounded-lg border border-slate-200 px-3 py-2 font-bold"/><span className="text-slate-400">Usado quando o colaborador não tem custo/hora cadastrado.</span></div>}

    {/* Tab 1: Entries Table */}
    {activeTab === 'lancamentos' && (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><p className="text-slate-500">{filteredEntries.length} lançamentos · {allDates?'Toda a carteira':'Período do filtro global'}</p><label className="flex items-center gap-2 text-slate-600"><input type="checkbox" checked={allDates} onChange={e=>setAllDates(e.target.checked)}/> Mostrar toda a carteira</label></div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar descrição, fornecedor, OS..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'Todos' | FinancialEntryType)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="Todos">Entradas e Saídas</option>
            <option value="Entrada">Somente Entradas</option>
            <option value="Saída">Somente Saídas</option>
          </select>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="Todas">Todas as categorias</option>
            <optgroup label="Receitas (Entradas)">
              {getCategoriesByType('Entrada').map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Despesas (Saídas)">
              {getCategoriesByType('Saída').map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'Todos' | FinancialStatus)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="Todos">Todos os status</option>
            <option value="Pago">Pago</option>
            <option value="Pendente">Em aberto (inclui atrasados)</option>
            <option value="Atrasado">Atrasado</option>
          </select>
          <button
            onClick={clearFilters}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            Limpar
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Data / Venc.</th>
                  <th className="py-3 px-4">Categoria (Padrão)</th>
                  <th className="py-3 px-4">Descrição / Fornecedor</th>
                  <th className="py-3 px-4">OS</th>
                  <th className="py-3 px-4">Pagamento</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      Nenhum lançamento encontrado com os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => {
                    const linkedOs = state.workOrders.find((o) => o.id === entry.osId);
                    const catMeta = getCategoryMeta(entry.category);
                    const CatIcon = catMeta.icon;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{formatDate(entry.date)}</div>
                          <div className="text-[11px] text-slate-400">
                            Venc: {formatDate(entry.dueDate)}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${catMeta.badgeClass}`}
                          >
                            <CatIcon className="w-3.5 h-3.5 shrink-0" />
                            {entry.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 max-w-[260px]">
                          <div className="font-semibold text-slate-900 truncate">
                            {entry.description}
                          </div>
                          {entry.supplierOrClient && (
                            <div className="text-xs text-slate-500 truncate">
                              {entry.supplierOrClient}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {linkedOs ? (
                            <Link
                              to={`/admin/ordens-servico/${linkedOs.id}`}
                              className="text-xs font-bold text-blue-800 hover:underline font-mono-num"
                            >
                              {linkedOs.number}
                            </Link>
                          ) : (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {entry.paymentMethod}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-extrabold whitespace-nowrap ${entry.type === 'Entrada' ? 'text-emerald-700' : 'text-orange-700'
                            }`}
                        >
                          {entry.type === 'Entrada' ? '+' : '-'} {formatCurrency(entry.amount)}
                        </td>
                        <td className="py-3 px-4">
                          <FinancialStatusBadge status={entry.status !== 'Pago' && entry.dueDate < today ? 'Atrasado' : entry.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => openEditModal(entry)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Editar"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteFinancialEntry(entry.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )}

    {/* Modal Add/Edit Entry */}
    <Modal
      open={modalOpen}
      onClose={() => setModalOpen(false)}
      title={
        editing
          ? 'Editar Lançamento Financeiro'
          : form.type === 'Entrada'
            ? 'Nova Entrada (Receita)'
            : 'Nova Saída (Despesa / Custo)'
      }
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="fin-form"
            className={`px-5 py-2 rounded-xl text-white text-sm font-bold shadow-sm ${form.type === 'Entrada'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-orange-600 hover:bg-orange-700'
              }`}
          >
            Salvar {form.type}
          </button>
        </>
      }
    >
      <form id="fin-form" onSubmit={handleSave} className="space-y-4">
        {/* Seletor Visual Entrada / Saída */}
        <div className="grid grid-cols-2 gap-2.5 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => handleTypeChangeInModal('Entrada')}
            className={`py-2 rounded-lg text-sm font-bold transition-all ${form.type === 'Entrada'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            + Entrada (Receita)
          </button>
          <button
            type="button"
            onClick={() => handleTypeChangeInModal('Saída')}
            className={`py-2 rounded-lg text-sm font-bold transition-all ${form.type === 'Saída'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            − Saída (Gasto / Custo)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Categoria *</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as FinancialCategory })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {form.type === 'Entrada' ? (
                getCategoriesByType('Entrada').map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))
              ) : (
                FINANCIAL_GROUPS.filter((g) => g.type === 'Saída').map((grp) => (
                  <optgroup key={grp.id} label={grp.label}>
                    {getCategoriesByType('Saída')
                      .filter((c) => c.group === grp.id)
                      .map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Valor (R$) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.amount || ''}
              onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num font-bold"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Descrição *</label>
          <input
            type="text"
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder={
              form.type === 'Entrada'
                ? 'Ex.: Faturamento OS-0008 — Molde Bomba Hidráulica'
                : 'Ex.: Abastecimento Fiorino / Conta de Energia / Almoço Equipe'
            }
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Fornecedor / Estabelecimento
            </label>
            <input
              type="text"
              value={form.supplierOrClient || ''}
              onChange={(e) => setForm({ ...form, supplierOrClient: e.target.value })}
              placeholder="Ex.: Posto Shell, CPFL, Villares..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Vincular a OS (opcional)
            </label>
            <select
              value={form.osId}
              onChange={(e) => setForm({ ...form, osId: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Despesa / Receita Geral</option>
              {state.workOrders.map((os) => (
                <option key={os.id} value={os.id}>
                  {os.number} — {os.toolName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Data</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Vencimento</label>
            <input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Forma de Pagamento
            </label>
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option>Transferência Bancária</option>
              <option>PIX / TED</option>
              <option>Boleto Bancário</option>
              <option>Cartão Corporativo</option>
              <option>Débito Automático</option>
              <option>Dinheiro / Caixa</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as FinancialStatus })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="Pago">Pago</option>
              <option value="Pendente">Pendente</option>
              <option value="Atrasado">Atrasado</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Observações</label>
          <input
            type="text"
            value={form.notes || ''}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </form>
    </Modal>
  </div>
);
};
