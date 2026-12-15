import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Timer,
  Wallet,
  Boxes,
  Users,
  BarChart3,
  Database,
  Menu,
  X,
  Bell,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  UserCheck,
  Clock3,
  FileText,
  Settings,
  Factory,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isOSOverdue } from '../../utils/format';
import { GlobalDateFilterButton } from '../ui/GlobalDateFilterButton';
import { UpdateAppButton } from '../ui/UpdateAppButton';
import { ProfileMenu } from './ProfileMenu';

const navItems = [
  {
    to: '/admin',
    label: 'Dashboard Geral',
    subtitle: 'Visão executiva da produção, prazos e resultados da ferramentaria.',
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/admin/ordens-servico',
    label: 'Ordens de Serviço',
    subtitle: 'Acompanhe visualmente o fluxo das OSs em aberto, em andamento e finalizadas.',
    icon: ClipboardList,
  },
  {
    to: '/admin/apontamentos',
    label: 'Apontamentos',
    subtitle: 'Inteligência de produção por linha, máquina e colaborador.',
    icon: Timer,
  },
  {
    to: '/admin/maquinas',
    label: 'Máquinas',
    subtitle: 'Utilização diária, operadores e ordens produzidas por máquina.',
    icon: Factory,
  },
  {
    to: '/admin/financeiro',
    label: 'Financeiro',
    subtitle: 'Entradas, centros de custo, contas a pagar/receber e margem por OS.',
    icon: Wallet,
  },
  {
    to: '/admin/estoque',
    label: 'Estoque e Insumos',
    subtitle: 'Kanban visual de reposição, entradas, saídas e lista de compras.',
    icon: Boxes,
  },
  {
    to: '/admin/rh',
    label: 'RH / Ponto',
    subtitle: 'Painel de gestão de pessoas, ponto individual, turnos, folha e importação AGL_001.TXT.',
    icon: Users,
  },
  {
    to: '/admin/relatorios',
    label: 'Relatórios',
    subtitle: 'Produtividade por operador, máquina, peça e custos estimados.',
    icon: BarChart3,
  },
  {
    to: '/admin/cadastros',
    label: 'Cadastros',
    subtitle: 'Máquinas e operadores com foto, clientes e tipos de operação.',
    icon: Database,
  },
  {
    to: '/admin/configuracoes',
    label: 'Configurações',
    subtitle: 'Backups e limpeza segura dos dados operacionais.',
    icon: Settings,
  },
];

const rhSubItems = [
  { aba: 'visao-geral', label: 'Visão Geral', icon: LayoutDashboard },
  { aba: 'ponto-individual', label: 'Ponto & Presença', icon: UserCheck },
  { aba: 'colaboradores', label: 'Colaboradores', icon: Users },
  { aba: 'turnos', label: 'Turnos & Escalas', icon: Clock3 },
  { aba: 'pagamentos', label: 'Folha & Pagamentos', icon: Wallet },
  { aba: 'importacao', label: 'Importar Ponto (TXT)', icon: FileText },
];

export const AdminLayout: React.FC = () => {
  const { state, sqliteStatus, setRole } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem('mandre_sidebar_collapsed') === '1'
  );
  const [rhExpanded, setRhExpanded] = useState(() => location.pathname.startsWith('/admin/rh'));
  const [now, setNow] = useState(() => new Date());

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('mandre_sidebar_collapsed', next ? '1' : '0');
      return next;
    });
  };

  useEffect(() => {
    if (location.pathname.startsWith('/admin/rh')) {
      setRhExpanded(true);
    }
  }, [location.pathname]);

  const currentRhAba = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return params.get('aba') || 'visao-geral';
  }, [location.search]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const currentNav = useMemo(() => {
    const exact = navItems.find((n) => n.end && location.pathname === n.to);
    if (exact) return exact;
    const prefix = navItems.find((n) => !n.end && location.pathname.startsWith(n.to));
    return prefix || navItems[0];
  }, [location.pathname]);

  const CurrentIcon = currentNav.icon;

  const alerts = useMemo(() => {
    const list: { id: string; title: string; subtitle: string; to: string; tone: 'red' | 'amber' }[] = [];
    state.workOrders
      .filter((o) => isOSOverdue(o))
      .forEach((o) =>
        list.push({
          id: `os_${o.id}`,
          title: `${o.number} atrasada`,
          subtitle: o.toolName,
          to: `/admin/ordens-servico/${o.id}`,
          tone: 'red',
        })
      );
    state.inventoryItems
      .filter((i) => i.currentStock <= (i.criticalStock ?? Math.max(1, Math.floor(i.minStock * 0.5))))
      .forEach((i) =>
        list.push({
          id: `inv_${i.id}`,
          title: `Estoque crítico: ${i.name}`,
          subtitle: `Saldo: ${i.currentStock} ${i.unit} (Comprar urgente)`,
          to: '/admin/estoque',
          tone: 'red',
        })
      );
    state.financialEntries
      .filter((f) => f.type === 'Saída' && f.status === 'Atrasado')
      .forEach((f) =>
        list.push({
          id: `fin_${f.id}`,
          title: `Conta atrasada: ${f.description}`,
          subtitle: `Categoria: ${f.category}`,
          to: '/admin/financeiro',
          tone: 'amber',
        })
      );
    return list;
  }, [state.workOrders, state.inventoryItems, state.financialEntries]);

  const handleSwitchToOperator = () => {
    setRole('operator');
    navigate('/colaborador');
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
    setRole('operator');
    navigate('/');
  };

  const timeLabel = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="relative flex flex-col h-full bg-gradient-to-b from-[#041129] via-[#071b3d] to-[#041028] text-slate-200 select-none overflow-hidden">
      {/* Detalhes diagonais geométricos azul royal */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -bottom-12 -left-12 w-56 h-56 bg-blue-600/20 rotate-45 blur-xl" />
        <div className="absolute bottom-14 -right-16 w-48 h-24 bg-gradient-to-r from-blue-600/25 to-sky-400/10 -rotate-45" />
        <div className="absolute bottom-4 -right-10 w-44 h-12 bg-gradient-to-r from-blue-500/30 to-transparent -rotate-45" />
        <div className="absolute top-0 right-0 w-px h-full bg-gradient-to-b from-blue-400/20 via-blue-500/10 to-transparent" />
      </div>

      {/* Brand Logo Oficial M.André Tools + Seta de Minimizar */}
      <div
        className={`relative z-10 pt-3 pb-2.5 flex items-center border-b border-blue-900/50 ${
          collapsed ? 'flex-col gap-2 px-2' : 'justify-between gap-2 px-3'
        }`}
      >
        <div className={collapsed ? 'flex justify-center' : 'flex-1 min-w-0'}>
          {collapsed ? (
            <img
              src="/app-icon.png"
              alt="M.André Tools"
              className="w-9 h-9 object-contain rounded-lg shadow-sm"
            />
          ) : (
            <img
              src="/logo-mandre.png"
              alt="M.André Tools Ferramentaria"
              className="w-full max-h-10 object-contain rounded-lg shadow-sm"
            />
          )}
        </div>

        {/* Seta para minimizar/expandir no Desktop */}
        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
          title={collapsed ? 'Expandir menu lateral' : 'Minimizar menu lateral'}
          aria-label={collapsed ? 'Expandir menu lateral' : 'Minimizar menu lateral'}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>

        {/* Fechar no Mobile */}
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 rounded-lg text-slate-400 hover:text-white hover:bg-blue-900/50 shrink-0"
          aria-label="Fechar menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navegação agrupada sem barra de scroll visível */}
      <nav
        className={`relative z-10 flex-1 py-2.5 space-y-2.5 overflow-y-auto no-scrollbar ${
          collapsed ? 'px-2' : 'px-2.5'
        }`}
      >
        {(
          [
            { group: 'Operação', items: navItems.slice(0, 3) },
            { group: 'Gestão', items: navItems.slice(3, 7) },
            { group: 'Base', items: navItems.slice(7) },
          ] as const
        ).map((sec) => (
          <div key={sec.group} className="space-y-0.5">
            {!collapsed && (
              <div className="px-3 pb-1 text-[9.5px] font-bold uppercase tracking-widest text-sky-300/60">
                {sec.group}
              </div>
            )}
            {sec.items.map((item) => {
              const Icon = item.icon;
              if (item.to === '/admin/rh') {
                const isRhRoute = location.pathname.startsWith('/admin/rh');
                return (
                  <div key={item.to} className="space-y-1">
                    <div
                      className={`flex items-center rounded-full transition-all ${
                        collapsed ? 'justify-center' : 'justify-between'
                      } ${
                        isRhRoute
                          ? 'bg-gradient-to-r from-[#1a62ff] via-[#2176ff] to-[#1aa3ff] text-white shadow-[0_4px_18px_rgba(26,98,255,0.55)]'
                          : 'text-slate-300/90 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <button
                        type="button"
                        title={collapsed ? item.label : undefined}
                        onClick={() => {
                          if (collapsed) {
                            setSidebarCollapsed(false);
                            localStorage.setItem('mandre_sidebar_collapsed', '0');
                          }
                          setRhExpanded(true);
                          navigate('/admin/rh?aba=visao-geral');
                          setMobileOpen(false);
                        }}
                        className={`flex items-center py-2 text-[13px] font-semibold min-w-0 ${
                          collapsed
                            ? 'justify-center px-2.5 w-full'
                            : 'flex-1 gap-2.5 pl-3.5 pr-1 text-left'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </button>
                      {!collapsed && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRhExpanded((prev) => !prev);
                          }}
                          className="p-2 pr-3 rounded-r-full hover:bg-white/10 transition"
                          aria-label={rhExpanded ? 'Recolher submódulos de RH' : 'Expandir submódulos de RH'}
                        >
                          {rhExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {!collapsed && rhExpanded && (
                      <div className="ml-3.5 pl-2.5 border-l border-blue-400/25 space-y-0.5 py-0.5">
                        {rhSubItems.map((sub) => {
                          const SubIcon = sub.icon;
                          const subActive = isRhRoute && currentRhAba === sub.aba;
                          return (
                            <button
                              key={sub.aba}
                              type="button"
                              onClick={() => {
                                navigate(`/admin/rh?aba=${sub.aba}`);
                                setMobileOpen(false);
                              }}
                              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all text-left ${
                                subActive
                                  ? 'bg-sky-400/20 text-white font-semibold border border-sky-400/30'
                                  : 'text-slate-300/80 hover:bg-white/8 hover:text-white'
                              }`}
                            >
                              <SubIcon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                              <span className="truncate">{sub.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center rounded-full text-[13px] font-semibold transition-all ${
                      collapsed ? 'justify-center px-2.5 py-2' : 'gap-2.5 px-3.5 py-2'
                    } ${
                      isActive
                        ? 'bg-gradient-to-r from-[#1a62ff] via-[#2176ff] to-[#1aa3ff] text-white shadow-[0_4px_18px_rgba(26,98,255,0.55)]'
                        : 'text-slate-300/90 hover:bg-white/8 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

    </div>
  );

  const isRhRoute = location.pathname.startsWith('/admin/rh');
  const isDashboardRoute = location.pathname === '/admin' || location.pathname === '/admin/';
  const isProductionRoute = location.pathname === '/admin/apontamentos';
  const useUnifiedHeader = isRhRoute || isDashboardRoute || isProductionRoute;
  const currentRhSub = useMemo(
    () => rhSubItems.find((s) => s.aba === currentRhAba) || rhSubItems[0],
    [currentRhAba]
  );

  return (
    <div className="min-h-screen flex bg-[#eef3fa] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 fixed inset-y-0 left-0 z-30 no-print shadow-xl shadow-slate-900/20 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-56'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[85vw] h-full z-10">
            {renderSidebarContent(false)}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-56'
        }`}
      >
        {useUnifiedHeader ? (
          /* HEADER ÚNICO CONCENTRADO (DASHBOARD E RH — REGRA: TUDO NO HEADER, ZERO SUBHEADER!) */
          <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 no-print shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                aria-label="Abrir menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
                <span className="font-semibold text-slate-400 hidden sm:inline">
                  {isRhRoute ? 'RH / Ponto' : 'M.André Tools'}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline shrink-0" />
                <span className="font-extrabold text-slate-900 truncate">
                  {isRhRoute ? currentRhSub.label : isProductionRoute ? 'Apontamentos · Produção' : 'Painel Executivo'}
                </span>
              </div>
              <span
                className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  sqliteStatus === 'connected'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
                title={
                  sqliteStatus === 'connected'
                    ? 'SQLite ativo em disco (data/mandre.sqlite)'
                    : 'Cache local ativo'
                }
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    sqliteStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {sqliteStatus === 'connected' ? 'SQLite' : 'Local'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {/* Filtro Global de Data (Mês / Ano / Período com dados reais) */}
              <GlobalDateFilterButton />
              <UpdateAppButton compact />

              {/* Portal onde a tela atual concentra seus botões de ação */}
              <div id="admin-header-actions" className="flex flex-wrap items-center gap-2" />

              {/* Sino de Alertas */}
              <div className="relative">
                <button
                  onClick={() => setAlertsOpen((o) => !o)}
                  className="relative p-1.5 rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                  title="Alertas operacionais"
                >
                  <Bell className="w-4 h-4" />
                  {alerts.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                      {alerts.length}
                    </span>
                  )}
                </button>
                {alertsOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setAlertsOpen(false)} />
                    <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-xl shadow-xl border border-slate-200 z-40 overflow-hidden">
                      <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800 uppercase">
                          Alertas Operacionais ({alerts.length})
                        </span>
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {alerts.length === 0 ? (
                          <div className="p-4 text-center text-xs text-slate-500">
                            Tudo em dia! Nenhum alerta pendente.
                          </div>
                        ) : (
                          alerts.map((al) => (
                            <button
                              key={al.id}
                              onClick={() => {
                                setAlertsOpen(false);
                                navigate(al.to);
                              }}
                              className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 flex items-start gap-2.5"
                            >
                              <AlertTriangle
                                className={`w-4 h-4 mt-0.5 shrink-0 ${
                                  al.tone === 'red' ? 'text-red-600' : 'text-amber-500'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  {al.title}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {al.subtitle}
                                </div>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <ProfileMenu key={location.key} onSwitchToOperator={handleSwitchToOperator} onLogout={handleLogout} />
            </div>
          </header>
        ) : (
          /* TOPO INDUSTRIAL COM BANNER CNC (demais módulos do ERP) */
          <div
            className="relative z-20 border-b border-slate-200/80 shadow-xs no-print bg-cover bg-right"
            style={{
              backgroundImage: `linear-gradient(90deg, rgba(244,248,255,0.97) 0%, rgba(244,248,255,0.92) 42%, rgba(235,243,255,0.45) 68%, rgba(235,243,255,0.12) 100%), url('/cnc-hero-banner.jpg')`,
            }}
          >
            {/* Barra Superior (Ambiente + Data/Hora + Alertas + Ícone Oficial) */}
            <header className="px-3 sm:px-5 pt-2.5 pb-1.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  onClick={() => setMobileOpen(true)}
                  className="lg:hidden p-1.5 rounded-lg bg-white/80 text-slate-700 hover:bg-white shadow-2xs"
                  aria-label="Abrir menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <span className="w-1 h-7 rounded-full bg-gradient-to-b from-blue-600 to-sky-400 shrink-0" />
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-medium text-slate-500">
                    Ambiente Administrativo
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    M.André Tools — Ferramentaria
                  </div>
                </div>
              </div>

              {/* Pílula Direita: Filtro Global de Data, Hora, Sino de Alertas e App Icon */}
              <div className="flex items-center gap-2 shrink-0">
                <GlobalDateFilterButton />

                <div className="flex items-center gap-2 bg-white/90 backdrop-blur-md border border-white/80 shadow-sm rounded-full px-3 py-1 shrink-0">
                  <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-700 font-mono-num pr-2 border-r border-slate-200">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    {timeLabel}
                  </div>

                {/* Sino de Alertas */}
                <div className="relative">
                  <button
                    onClick={() => setAlertsOpen((o) => !o)}
                    className="relative p-1 rounded-full text-slate-700 hover:bg-slate-100 transition-colors"
                    title="Alertas operacionais"
                  >
                    <Bell className="w-4 h-4" />
                    {alerts.length > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                        {alerts.length}
                      </span>
                    )}
                  </button>

                  {alertsOpen && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setAlertsOpen(false)} />
                      <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-xl shadow-xl border border-slate-200 z-40 overflow-hidden">
                        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                          <span className="text-xs font-extrabold text-slate-800 uppercase">
                            Alertas Operacionais ({alerts.length})
                          </span>
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                          {alerts.length === 0 ? (
                            <div className="p-4 text-center text-xs text-slate-500">
                              Tudo em dia! Nenhum alerta pendente.
                            </div>
                          ) : (
                            alerts.map((al) => (
                              <button
                                key={al.id}
                                onClick={() => {
                                  setAlertsOpen(false);
                                  navigate(al.to);
                                }}
                                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 flex items-start gap-2.5"
                              >
                                <AlertTriangle
                                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                                    al.tone === 'red' ? 'text-red-600' : 'text-amber-500'
                                  }`}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">
                                    {al.title}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {al.subtitle}
                                  </div>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <ProfileMenu key={location.key} onSwitchToOperator={handleSwitchToOperator} onLogout={handleLogout} />
                </div>
              </div>
            </header>

            {/* Faixa Hero Compacta do Módulo Atual */}
            <div className="px-3 sm:px-5 pb-3 pt-1 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1a62ff] to-[#0ea5e9] text-white flex items-center justify-center shadow-md shadow-blue-600/30 shrink-0">
                <CurrentIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {currentNav.label}
                </h2>
                <p className="text-xs text-slate-600 truncate hidden sm:block">
                  {currentNav.subtitle}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Page Outlet */}
        <main className={`flex-1 w-full mx-auto ${useUnifiedHeader ? 'p-3' : 'p-3 sm:p-4'}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};
