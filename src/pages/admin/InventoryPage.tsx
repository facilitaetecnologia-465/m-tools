import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Boxes,
  Plus,
  Search,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Edit3,
  Trash2,
  History,
  Package,
  DollarSign,
  RotateCcw,
  Kanban,
  LayoutGrid,
  List,
  ShoppingCart,
  CheckCircle2,
  MapPin,
  Copy,
  Printer,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  InventoryCategory,
  InventoryItem,
  InventoryMovementType,
} from '../../types';
import { formatCurrency, formatDate } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';

const INVENTORY_CATEGORIES: InventoryCategory[] = [
  'Aços e Metais',
  'Ferramentas de Corte',
  'Insumos de Usinagem',
  'Fixadores e Componentes',
  'EPIs e Segurança',
  'Manutenção e Lubrificantes',
  'Outros',
];

const UNITS = ['un', 'kg', 'barra', 'L', 'cx', 'm', 'par'];

type StockLevel = 'critical' | 'warning' | 'ok';

function getItemCriticalThreshold(item: InventoryItem): number {
  return item.criticalStock ?? Math.max(1, Math.floor(item.minStock * 0.5));
}

function getStockLevel(item: InventoryItem): StockLevel {
  const crit = getItemCriticalThreshold(item);
  if (item.currentStock <= crit) return 'critical';
  if (item.currentStock <= item.minStock) return 'warning';
  return 'ok';
}

export const InventoryPage: React.FC = () => {
  const {
    state,
    matchesDateFilter,
    saveInventoryItem,
    deleteInventoryItem,
    registerInventoryMovement,
    addToast,
  } = useApp();

  const [tab, setTab] = useState<'itens' | 'movimentacoes'>('itens');
  const [viewMode, setViewMode] = useState<'kanban' | 'cards' | 'list'>('kanban');
  const [shoppingModalOpen, setShoppingModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('Todas');

  // Filtros de movimentações
  const [movTypeFilter, setMovTypeFilter] = useState<'Todos' | InventoryMovementType>('Todos');
  const [movSearch, setMovSearch] = useState('');

  // Modal de Item
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemForm, setItemForm] = useState<Omit<InventoryItem, 'id'> & { id?: string }>({
    code: '',
    name: '',
    category: 'Aços e Metais',
    unit: 'un',
    currentStock: 15,
    criticalStock: 5,
    minStock: 10,
    unitCost: 0,
    location: '',
    supplier: '',
    notes: '',
  });

  // Modal de Movimentação
  const [movModalOpen, setMovModalOpen] = useState(false);
  const [movItem, setMovItem] = useState<InventoryItem | null>(null);
  const [movType, setMovType] = useState<InventoryMovementType>('Entrada');
  const [movQty, setMovQty] = useState<number>(1);
  const [movUnitCost, setMovUnitCost] = useState<number>(0);
  const [movDate, setMovDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [movOsId, setMovOsId] = useState<string>('');
  const [movOperatorId, setMovOperatorId] = useState<string>('');
  const [movDocRef, setMovDocRef] = useState<string>('');
  const [movNotes, setMovNotes] = useState<string>('');
  const [createFinEntry, setCreateFinEntry] = useState<boolean>(false);

  const kpis = useMemo(() => {
    const totalItems = state.inventoryItems.length;
    const totalValue = state.inventoryItems.reduce(
      (s, i) => s + i.currentStock * i.unitCost,
      0
    );
    const criticalCount = state.inventoryItems.filter(
      (i) => getStockLevel(i) === 'critical'
    ).length;
    const warningCount = state.inventoryItems.filter(
      (i) => getStockLevel(i) === 'warning'
    ).length;
    return { totalItems, totalValue, criticalCount, warningCount };
  }, [state.inventoryItems]);

  const shoppingListItems = useMemo(() => {
    return state.inventoryItems
      .filter((i) => getStockLevel(i) !== 'ok')
      .map((item) => {
        const level = getStockLevel(item);
        const targetStock = Math.max(item.minStock + 5, Math.ceil(item.minStock * 1.5));
        const suggestedQty = Math.max(1, Math.ceil(targetStock - item.currentStock));
        return {
          item,
          level,
          suggestedQty,
          estimatedTotal: suggestedQty * item.unitCost,
        };
      })
      .sort((a, b) => (a.level === 'critical' ? -1 : 1) - (b.level === 'critical' ? -1 : 1));
  }, [state.inventoryItems]);

  const handleCopyShoppingWhatsApp = async () => {
    const lines = [
      `*LISTA DE COMPRAS — M.ANDRÉ TOOLS FERRAMENTARIA*`,
      `Data: ${new Date().toLocaleDateString('pt-BR')}`,
      ``,
      ...shoppingListItems.map(
        (row, idx) =>
          `${idx + 1}. ${row.level === 'critical' ? '[URGENTE] ' : '[ATENÇÃO] '}${row.item.name} (${row.item.code
          }) — Pedir: *${row.suggestedQty} ${row.item.unit}* (Saldo: ${row.item.currentStock} ${row.item.unit
          })${row.item.supplier ? ` | Forn.: ${row.item.supplier}` : ''}`
      ),
      ``,
      `Estimativa total: *${formatCurrency(
        shoppingListItems.reduce((s, r) => s + r.estimatedTotal, 0)
      )}*`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      addToast({
        type: 'success',
        title: 'Lista copiada para o WhatsApp!',
        description: 'Basta colar (Ctrl+V) na conversa com o fornecedor ou compras.',
      });
    } catch {
      addToast({ type: 'error', title: 'Não foi possível copiar automaticamente.' });
    }
  };

  const handlePrintShoppingList = () => {
    const logoUrl = `${window.location.origin}/logo-mandre.png`;
    const totalEst = shoppingListItems.reduce((s, r) => s + r.estimatedTotal, 0);
    const rowsHtml = shoppingListItems
      .map(
        (r, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td style="font-family:monospace;font-weight:700;">${r.item.code}</td>
        <td><strong>${r.item.name}</strong><div style="font-size:10px;color:#64748b;">${r.item.supplier || 'Sem fornecedor'
          }</div></td>
        <td style="text-align:center;font-weight:700;color:${r.level === 'critical' ? '#b91c1c' : '#b45309'
          };">${r.level === 'critical' ? 'URGENTE' : 'ATENÇÃO'}</td>
        <td style="text-align:right;font-family:monospace;">${r.item.currentStock} ${r.item.unit
          }</td>
        <td style="text-align:right;font-family:monospace;font-weight:800;color:#1e3a8a;">${r.suggestedQty
          } ${r.item.unit}</td>
        <td style="text-align:right;font-family:monospace;">${formatCurrency(r.estimatedTotal)}</td>
      </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8" /><title>Lista de Compras</title>
    <style>
      @page { size: A4 portrait; margin: 12mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; font-size: 11px; margin: 0; }
      .hdr { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #0b192c; padding-bottom:8px; margin-bottom:12px; }
      table { width:100%; border-collapse:collapse; }
      th, td { border:1px solid #cbd5e1; padding:6px 8px; }
      th { background:#0b192c; color:#fff; font-size:10px; text-transform:uppercase; }
    </style></head><body>
      <div class="hdr">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="${logoUrl}" style="height:40px;" />
          <div><div style="font-size:15px;font-weight:800;">SOLICITAÇÃO DE COMPRAS — ESTOQUE</div><div style="font-size:10px;color:#475569;">Emissão: ${new Date().toLocaleString(
      'pt-BR'
    )}</div></div>
        </div>
        <div style="font-weight:800;color:#1e3a8a;">${shoppingListItems.length} item(ns)</div>
      </div>
      <table><thead><tr><th>#</th><th>Código</th><th>Material / Fornecedor</th><th>Prioridade</th><th>Saldo</th><th>Qtd Sugerida</th><th>Custo Est.</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot><tr><td colspan="6" style="text-align:right;font-weight:800;background:#f1f5f9;">TOTAL ESTIMADO</td><td style="text-align:right;font-weight:800;font-family:monospace;background:#eff6ff;color:#1e3a8a;">${formatCurrency(
      totalEst
    )}</td></tr></tfoot></table>
    </body></html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc && iframe.contentWindow) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1200);
      }, 250);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.inventoryItems.filter((item) => {
      if (catFilter !== 'Todas' && item.category !== catFilter) return false;
      if (q) {
        const match =
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          (item.supplier || '').toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [state.inventoryItems, search, catFilter]);

  const filteredMovements = useMemo(() => {
    const q = movSearch.trim().toLowerCase();
    return state.inventoryMovements
      .filter((m) => {
        if (!matchesDateFilter(m.date)) return false;
        if (movTypeFilter !== 'Todos' && m.type !== movTypeFilter) return false;
        if (q) {
          const item = state.inventoryItems.find((i) => i.id === m.itemId);
          const os = state.workOrders.find((o) => o.id === m.osId);
          const match =
            (item?.name || '').toLowerCase().includes(q) ||
            (item?.code || '').toLowerCase().includes(q) ||
            (os?.number || '').toLowerCase().includes(q) ||
            (m.documentRef || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
}, [state.inventoryMovements, state.inventoryItems, state.workOrders, movTypeFilter, movSearch, matchesDateFilter]);

const openNewItem = () => {
  const nextNum = state.inventoryItems.length + 1;
  setItemForm({
    code: `INS-${String(nextNum).padStart(3, '0')}`,
    name: '',
    category: 'Ferramentas de Corte',
    unit: 'un',
    currentStock: 15,
    criticalStock: 5,
    minStock: 10,
    unitCost: 0,
    location: '',
    supplier: '',
    notes: '',
  });
  setItemModalOpen(true);
};

const openEditItem = (item: InventoryItem) => {
  setItemForm({
    ...item,
    criticalStock: getItemCriticalThreshold(item),
  });
  setItemModalOpen(true);
};

const handleSaveItem = (e: React.FormEvent) => {
  e.preventDefault();
  if (!itemForm.name.trim()) return;
  saveInventoryItem(itemForm);
  setItemModalOpen(false);
};

const openMovementModal = (item: InventoryItem, type: InventoryMovementType) => {
  setMovItem(item);
  setMovType(type);
  setMovQty(1);
  setMovUnitCost(item.unitCost);
  setMovDate(new Date().toISOString().slice(0, 10));
  setMovOsId('');
  setMovOperatorId(type === 'Saída' ? state.operators[0]?.id || '' : '');
  setMovDocRef('');
  setMovNotes('');
  setCreateFinEntry(type === 'Entrada');
  setMovModalOpen(true);
};

const handleConfirmMovement = (e: React.FormEvent) => {
  e.preventDefault();
  if (!movItem || movQty <= 0) return;
  registerInventoryMovement(
    {
      itemId: movItem.id,
      type: movType,
      quantity: movQty,
      unitCost: movUnitCost,
      date: movDate,
      osId: movOsId || undefined,
      operatorId: movOperatorId || undefined,
      documentRef: movDocRef.trim() || undefined,
      notes: movNotes.trim() || undefined,
    },
    { createFinancialEntry: createFinEntry }
  );
  setMovModalOpen(false);
};

const renderStockCard = (item: InventoryItem) => {
  const level = getStockLevel(item);
  const crit = getItemCriticalThreshold(item);
  const refMax = Math.max(item.minStock * 1.5, item.currentStock, 1);
  const pct = Math.min(100, Math.round((item.currentStock / refMax) * 100));

  const styles =
    level === 'critical'
      ? {
        border: 'border-red-300 border-t-red-600',
        bar: 'bg-red-600',
        badge: 'bg-red-100 text-red-700 border-red-200',
        badgeText: 'URGENTE — Comprar!',
        numColor: 'text-red-600',
      }
      : level === 'warning'
        ? {
          border: 'border-amber-300 border-t-amber-500',
          bar: 'bg-amber-500',
          badge: 'bg-amber-100 text-amber-800 border-amber-200',
          badgeText: 'Atenção — Pedir Compra',
          numColor: 'text-amber-700',
        }
        : {
          border: 'border-slate-200 border-t-emerald-500',
          bar: 'bg-emerald-500',
          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          badgeText: 'Estoque OK',
          numColor: 'text-emerald-700',
        };

  return (
    <div
      key={item.id}
      className={`bg-white rounded-xl border border-t-[3px] ${styles.border} p-2.5 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-2`}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-mono-num font-bold text-blue-900 bg-blue-50 px-1.5 py-0.5 rounded">
            {item.code}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold border ${styles.badge}`}
          >
            {styles.badgeText}
          </span>
        </div>

        <div>
          <h3 className="font-bold text-slate-900 text-xs leading-snug line-clamp-2">
            {item.name}
          </h3>
          <p className="text-[10px] text-slate-500 truncate">
            {item.category} {item.supplier ? `• ${item.supplier}` : ''}
          </p>
        </div>

        {/* Saldo compacto + régua Crítico / Atenção */}
        <div className="bg-slate-50 rounded-lg p-2 border border-slate-200/70 space-y-1">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-500">Saldo</span>
            <span className={`text-base font-extrabold font-mono-num ${styles.numColor}`}>
              {item.currentStock}{' '}
              <span className="text-[11px] font-bold text-slate-500">{item.unit}</span>
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${styles.bar}`} style={{ width: `${pct}%` }} />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-500">
            <span className="text-red-600 font-bold">Crít ≤{crit}</span>
            <span className="text-amber-700 font-bold">Pedir ≤{item.minStock}</span>
            <span>{formatCurrency(item.unitCost)}</span>
          </div>
        </div>

        {item.location && (
          <div className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{item.location}</span>
          </div>
        )}
      </div>

      {/* Botões rápidos 1-clique */}
      <div className="flex items-center gap-1 pt-1.5 border-t border-slate-100">
        <button
          onClick={() => openMovementModal(item, 'Entrada')}
          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
        >
          <ArrowDownToLine className="w-3 h-3" />
          Entrada
        </button>
        <button
          onClick={() => openMovementModal(item, 'Saída')}
          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold transition-colors"
        >
          <ArrowUpFromLine className="w-3 h-3" />
          Saída
        </button>
        <button
          onClick={() => openEditItem(item)}
          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
          title="Editar"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => deleteInventoryItem(item.id)}
          className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-600"
          title="Excluir"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

return (
  <div className="space-y-3">
    {/* Barra de ações rápidas */}
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div className="flex items-center gap-2.5 flex-wrap">
        {tab === 'itens' && (
          <div className="inline-flex items-center bg-white border border-slate-200 p-1 rounded-xl shadow-2xs">
            <button
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${viewMode === 'kanban'
                  ? 'bg-[#0b192c] text-white'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${viewMode === 'cards'
                  ? 'bg-[#0b192c] text-white'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${viewMode === 'list'
                  ? 'bg-[#0b192c] text-white'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <List className="w-3.5 h-3.5" />
              Lista
            </button>
          </div>
        )}

        <button
          onClick={() => setShoppingModalOpen(true)}
          disabled={shoppingListItems.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm disabled:opacity-40"
        >
          <ShoppingCart className="w-4 h-4" />
          Lista de Compras ({shoppingListItems.length})
        </button>

        <button
          onClick={openNewItem}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Novo Material
        </button>
      </div>
    </div>

    {/* KPI Cards */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <div className="bg-white rounded-xl border border-slate-200 border-t-[3px] border-t-red-600 p-2.5 shadow-2xs flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase text-red-700">Comprar Urgente</span>
          <div className="text-xl font-extrabold text-red-600 font-mono-num">{kpis.criticalCount}</div>
        </div>
        <AlertTriangle className="w-5 h-5 text-red-500" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 border-t-[3px] border-t-amber-500 p-2.5 shadow-2xs flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase text-amber-700">Pedir Compra</span>
          <div className="text-xl font-extrabold text-amber-700 font-mono-num">{kpis.warningCount}</div>
        </div>
        <ShoppingCart className="w-5 h-5 text-amber-500" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 border-t-[3px] border-t-blue-600 p-2.5 shadow-2xs flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase text-slate-500">Total de Itens</span>
          <div className="text-xl font-extrabold text-slate-900 font-mono-num">{kpis.totalItems}</div>
        </div>
        <Package className="w-5 h-5 text-blue-600" />
      </div>

      <div className="bg-gradient-to-br from-[#0b192c] to-blue-900 text-white rounded-xl p-2.5 shadow-sm flex items-center justify-between">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase text-sky-300">Valor em Estoque</span>
          <div className="text-lg font-extrabold font-mono-num truncate">
            {formatCurrency(kpis.totalValue)}
          </div>
        </div>
        <DollarSign className="w-5 h-5 text-sky-300 shrink-0" />
      </div>
    </div>

    {/* Tabs */}
    <div className="flex items-center gap-2 border-b border-slate-200">
      <button
        onClick={() => setTab('itens')}
        className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors ${tab === 'itens'
            ? 'border-blue-600 text-blue-700'
            : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
      >
        <Boxes className="w-4 h-4" />
        Controle de Estoque ({filteredItems.length})
      </button>
      <button
        onClick={() => setTab('movimentacoes')}
        className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors ${tab === 'movimentacoes'
            ? 'border-blue-600 text-blue-700'
            : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
      >
        <History className="w-4 h-4" />
        Histórico de Entradas e Saídas ({filteredMovements.length})
      </button>
    </div>

    {/* TAB 1: CONTROLE DE ESTOQUE */}
    {tab === 'itens' && (
      <div className="space-y-4">
        {/* Busca + Filtro */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, material, fornecedor ou local..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="Todas">Todas as categorias</option>
            {INVENTORY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            onClick={() => {
              setSearch('');
              setCatFilter('Todas');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            Limpar
          </button>
        </div>

        {/* VIEW 1: KANBAN DE REPOSIÇÃO */}
        {viewMode === 'kanban' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            {/* Coluna Crítico */}
            <div className="bg-red-50/60 rounded-2xl border border-red-200 p-3 space-y-3">
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-red-600 text-white shadow-xs">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
                  <AlertTriangle className="w-4 h-4" />
                  Urgente — Comprar Agora
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white text-red-700 text-xs font-extrabold font-mono-num">
                  {filteredItems.filter((i) => getStockLevel(i) === 'critical').length}
                </span>
              </div>
              <div className="space-y-3">
                {filteredItems.filter((i) => getStockLevel(i) === 'critical').length === 0 ? (
                  <div className="text-center py-8 text-xs text-red-700/60 bg-white/70 rounded-xl border border-dashed border-red-200">
                    Nenhum item em estado crítico
                  </div>
                ) : (
                  filteredItems
                    .filter((i) => getStockLevel(i) === 'critical')
                    .map((item) => renderStockCard(item))
                )}
              </div>
            </div>

            {/* Coluna Atenção */}
            <div className="bg-amber-50/60 rounded-2xl border border-amber-200 p-3 space-y-3">
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-500 text-white shadow-xs">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
                  <ShoppingCart className="w-4 h-4" />
                  Atenção — Pedir Compra
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white text-amber-800 text-xs font-extrabold font-mono-num">
                  {filteredItems.filter((i) => getStockLevel(i) === 'warning').length}
                </span>
              </div>
              <div className="space-y-3">
                {filteredItems.filter((i) => getStockLevel(i) === 'warning').length === 0 ? (
                  <div className="text-center py-8 text-xs text-amber-800/60 bg-white/70 rounded-xl border border-dashed border-amber-200">
                    Nenhum item em faixa de atenção
                  </div>
                ) : (
                  filteredItems
                    .filter((i) => getStockLevel(i) === 'warning')
                    .map((item) => renderStockCard(item))
                )}
              </div>
            </div>

            {/* Coluna Estoque OK */}
            <div className="bg-emerald-50/50 rounded-2xl border border-emerald-200 p-3 space-y-3">
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-600 text-white shadow-xs">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
                  <CheckCircle2 className="w-4 h-4" />
                  Estoque OK
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white text-emerald-700 text-xs font-extrabold font-mono-num">
                  {filteredItems.filter((i) => getStockLevel(i) === 'ok').length}
                </span>
              </div>
              <div className="space-y-3">
                {filteredItems.filter((i) => getStockLevel(i) === 'ok').length === 0 ? (
                  <div className="text-center py-8 text-xs text-emerald-800/60 bg-white/70 rounded-xl border border-dashed border-emerald-200">
                    Nenhum item nesta coluna
                  </div>
                ) : (
                  filteredItems
                    .filter((i) => getStockLevel(i) === 'ok')
                    .map((item) => renderStockCard(item))
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: CARDS */}
        {viewMode === 'cards' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredItems.map((item) => renderStockCard(item))}
          </div>
        )}

        {/* VIEW 3: LISTA */}
        {viewMode === 'list' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Código / Material</th>
                    <th className="py-3 px-4">Categoria</th>
                    <th className="py-3 px-4 text-right">Saldo</th>
                    <th className="py-3 px-4 text-right">Crítico / Atenção</th>
                    <th className="py-3 px-4 text-right">Valor Total</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => {
                    const crit = getItemCriticalThreshold(item);
                    const level = getStockLevel(item);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="text-[11px] font-mono-num font-bold text-blue-900">
                            {item.code}
                          </div>
                          <div className="font-bold text-slate-900">{item.name}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{item.category}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-extrabold ${level === 'critical'
                              ? 'text-red-600'
                              : level === 'warning'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                        >
                          {item.currentStock} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-xs text-slate-500">
                          ≤ {crit} / ≤ {item.minStock}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900">
                          {formatCurrency(item.currentStock * item.unitCost)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openMovementModal(item, 'Entrada')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold"
                            >
                              + Entrada
                            </button>
                            <button
                              onClick={() => openMovementModal(item, 'Saída')}
                              className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 text-xs font-bold"
                            >
                              − Saída
                            </button>
                            <button
                              onClick={() => openEditItem(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                            >
                              <Edit3 className="w-4 h-4" />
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
      </div>
    )}

    {/* TAB 2: MOVIMENTAÇÕES */}
    {tab === 'movimentacoes' && (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={movSearch}
              onChange={(e) => setMovSearch(e.target.value)}
              placeholder="Buscar por item, OS ou NF/Requisição..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <select
            value={movTypeFilter}
            onChange={(e) =>
              setMovTypeFilter(e.target.value as 'Todos' | InventoryMovementType)
            }
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="Todos">Todas as movimentações</option>
            <option value="Entrada">Somente Entradas</option>
            <option value="Saída">Somente Saídas</option>
            <option value="Ajuste">Somente Ajustes</option>
          </select>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Material / Insumo</th>
                  <th className="py-3 px-4 text-right">Qtd</th>
                  <th className="py-3 px-4 text-right">Valor Total</th>
                  <th className="py-3 px-4">OS Vinculada</th>
                  <th className="py-3 px-4">Responsável / Doc.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMovements.map((mov) => {
                  const item = state.inventoryItems.find((i) => i.id === mov.itemId);
                  const os = state.workOrders.find((o) => o.id === mov.osId);
                  const op = state.operators.find((o) => o.id === mov.operatorId);
                  return (
                    <tr key={mov.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(mov.date)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${mov.type === 'Entrada'
                              ? 'bg-emerald-50 text-emerald-700'
                              : mov.type === 'Saída'
                                ? 'bg-orange-50 text-orange-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                        >
                          {mov.type}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">
                          {item?.name || 'Item removido'}
                        </div>
                        {mov.notes && <div className="text-xs text-slate-500">{mov.notes}</div>}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                        {mov.type === 'Entrada' ? '+' : mov.type === 'Saída' ? '-' : '='}{' '}
                        {mov.quantity} {item?.unit || ''}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-800 whitespace-nowrap">
                        {formatCurrency(mov.quantity * mov.unitCost)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {os ? (
                          <Link
                            to={`/admin/ordens-servico/${os.id}`}
                            className="text-xs font-bold text-blue-800 hover:underline font-mono-num"
                          >
                            {os.number}
                          </Link>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{op?.name || 'Almoxarifado'}</div>
                        {mov.documentRef && (
                          <div className="font-mono-num text-[11px] text-slate-400">
                            {mov.documentRef}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )}

    {/* MODAL: Cadastrar / Editar Item (com níveis Crítico / Atenção / Saldo) */}
    <Modal
      open={itemModalOpen}
      onClose={() => setItemModalOpen(false)}
      title={itemForm.id ? 'Editar Item de Estoque' : 'Cadastrar Novo Material / Insumo'}
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={() => setItemModalOpen(false)}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="inv-item-form"
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
          >
            Salvar Item
          </button>
        </>
      }
    >
      <form id="inv-item-form" onSubmit={handleSaveItem} className="space-y-3.5">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Código *</label>
            <input
              required
              value={itemForm.code}
              onChange={(e) => setItemForm({ ...itemForm, code: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Categoria</label>
            <select
              value={itemForm.category}
              onChange={(e) =>
                setItemForm({ ...itemForm, category: e.target.value as InventoryCategory })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {INVENTORY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Descrição do Material / Insumo *
          </label>
          <input
            required
            value={itemForm.name}
            onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
            placeholder="Ex.: Fresa Metal Duro Ø12mm / Bloco Aço P20"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        {/* 3 Níveis do Kanban */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="text-[11px] font-bold uppercase text-slate-600">
            Níveis do Kanban de Reposição (Ex.: Crítico 5 | Atenção 10 | OK 15+)
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-red-700 mb-1">
                Crítico (Urgente)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={itemForm.criticalStock ?? 5}
                onChange={(e) =>
                  setItemForm({ ...itemForm, criticalStock: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-red-300 bg-white text-sm font-mono-num font-bold text-red-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-amber-700 mb-1">
                Atenção (Pedir)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={itemForm.minStock}
                onChange={(e) => setItemForm({ ...itemForm, minStock: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm font-mono-num font-bold text-amber-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                Saldo Atual
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={itemForm.currentStock}
                onChange={(e) =>
                  setItemForm({ ...itemForm, currentStock: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-sm font-mono-num font-bold text-emerald-700"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Unidade</label>
            <select
              value={itemForm.unit}
              onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Custo Unit. (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={itemForm.unitCost}
              onChange={(e) => setItemForm({ ...itemForm, unitCost: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Localização</label>
            <input
              value={itemForm.location}
              onChange={(e) => setItemForm({ ...itemForm, location: e.target.value })}
              placeholder="Ex.: Gaveteiro CNC G-02"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Fornecedor</label>
            <input
              value={itemForm.supplier || ''}
              onChange={(e) => setItemForm({ ...itemForm, supplier: e.target.value })}
              placeholder="Ex.: Villares, Sandvik..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </form>
    </Modal>

    {/* MODAL: Registrar Entrada / Saída */}
    <Modal
      open={movModalOpen && Boolean(movItem)}
      onClose={() => setMovModalOpen(false)}
      title={`Registrar ${movType} de Estoque`}
      subtitle={
        movItem
          ? `${movItem.code} — ${movItem.name} (Saldo atual: ${movItem.currentStock} ${movItem.unit})`
          : ''
      }
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={() => setMovModalOpen(false)}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="inv-mov-form"
            className={`px-5 py-2 rounded-xl text-white text-sm font-bold shadow-sm ${movType === 'Entrada'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-orange-600 hover:bg-orange-700'
              }`}
          >
            Confirmar {movType}
          </button>
        </>
      }
    >
      <form id="inv-mov-form" onSubmit={handleConfirmMovement} className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Quantidade ({movItem?.unit}) *
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={movQty}
              onChange={(e) => setMovQty(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Custo Unit. (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={movUnitCost}
              onChange={(e) => setMovUnitCost(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Data</label>
            <input
              type="date"
              value={movDate}
              onChange={(e) => setMovDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Vincular à OS (opcional)
            </label>
            <select
              value={movOsId}
              onChange={(e) => setMovOsId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Sem vínculo com OS</option>
              {state.workOrders.map((os) => (
                <option key={os.id} value={os.id}>
                  {os.number} — {os.toolName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Operador / Responsável
            </label>
            <select
              value={movOperatorId}
              onChange={(e) => setMovOperatorId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Almoxarifado / Compras</option>
              {state.operators.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">NF / Requisição</label>
            <input
              value={movDocRef}
              onChange={(e) => setMovDocRef(e.target.value)}
              placeholder={movType === 'Entrada' ? 'Ex.: NF-48210' : 'Ex.: REQ-0120'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Observação</label>
            <input
              value={movNotes}
              onChange={(e) => setMovNotes(e.target.value)}
              placeholder="Detalhes da movimentação..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50 border border-blue-200 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={createFinEntry}
            onChange={(e) => setCreateFinEntry(e.target.checked)}
            className="mt-0.5 rounded border-blue-300 text-blue-600"
          />
          <span className="text-blue-900">
            <strong>Integrar com o Financeiro:</strong> lançar automaticamente uma saída de{' '}
            <strong className="font-mono-num">{formatCurrency(movQty * movUnitCost)}</strong> no
            módulo Financeiro{movOsId ? ' vinculada a esta OS' : ''}.
          </span>
        </label>
      </form>
    </Modal>
    {/* MODAL: Lista de Compras Automática */}
    <Modal
      open={shoppingModalOpen}
      onClose={() => setShoppingModalOpen(false)}
      title="Lista de Compras Automática"
      subtitle="Itens em estado Urgente e Atenção com quantidade sugerida para reposição"
      size="lg"
      footer={
        <>
          <button
            onClick={() => setShoppingModalOpen(false)}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
          >
            Fechar
          </button>
          <button
            onClick={handleCopyShoppingWhatsApp}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <Copy className="w-4 h-4" />
            Copiar p/ WhatsApp
          </button>
          <button
            onClick={handlePrintShoppingList}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b192c] hover:bg-slate-800 text-white text-xs font-bold"
          >
            <Printer className="w-4 h-4" />
            Imprimir A4
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                <th className="py-2 px-3">Prioridade</th>
                <th className="py-2 px-3">Material / Fornecedor</th>
                <th className="py-2 px-3 text-right">Saldo</th>
                <th className="py-2 px-3 text-right">Qtd Sugerida</th>
                <th className="py-2 px-3 text-right">Custo Est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shoppingListItems.map((row) => (
                <tr key={row.item.id}>
                  <td className="py-2 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${row.level === 'critical'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                        }`}
                    >
                      {row.level === 'critical' ? 'URGENTE' : 'ATENÇÃO'}
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <div className="font-bold text-slate-900">{row.item.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {row.item.code} {row.item.supplier ? `• ${row.item.supplier}` : ''}
                    </div>
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-red-600 font-bold">
                    {row.item.currentStock} {row.item.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num font-extrabold text-blue-900">
                    +{row.suggestedQty} {row.item.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num font-bold text-slate-800">
                    {formatCurrency(row.estimatedTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between items-center bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-sm font-extrabold text-blue-900">
          <span>Estimativa Total do Pedido</span>
          <span className="font-mono-num">
            {formatCurrency(shoppingListItems.reduce((s, r) => s + r.estimatedTotal, 0))}
          </span>
        </div>
      </div>
    </Modal>
  </div>
);
};
