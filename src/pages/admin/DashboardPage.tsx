import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Wallet,
  Boxes,
  Users,
  Plus,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Cpu,
  ChevronRight,
  BarChart3,
  Clock,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatCurrency,
  formatDurationCompact,
  getTimeLogMetrics,
  isOSOverdue,
} from '../../utils/format';

export const DashboardPage: React.FC = () => {
  const { state, matchesDateFilter } = useApp();
  const navigate = useNavigate();
  const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderEl(document.getElementById('admin-header-actions'));
  }, []);

  const filteredWorkOrders = useMemo(
    () => state.workOrders.filter((o) => matchesDateFilter(o.openedAt)),
    [state.workOrders, matchesDateFilter]
  );
  const filteredTimeLogs = useMemo(
    () => state.timeLogs.filter((t) => matchesDateFilter(t.startedAt.slice(0, 10))),
    [state.timeLogs, matchesDateFilter]
  );
  const filteredFinancial = useMemo(
    () => state.financialEntries.filter((f) => matchesDateFilter(f.date)),
    [state.financialEntries, matchesDateFilter]
  );
  const filteredTimesheets = useMemo(
    () => state.timesheetRecords.filter((r) => matchesDateFilter(r.date)),
    [state.timesheetRecords, matchesDateFilter]
  );

  const metrics = useMemo(() => {
    const totalOS = filteredWorkOrders.length;
    const abertas = filteredWorkOrders.filter((o) => o.status === 'Aberta').length;
    const emProducao = filteredWorkOrders.filter((o) => o.status === 'Em produção').length;
    const pausadas = filteredWorkOrders.filter((o) => o.status === 'Pausada').length;
    const concluidas = filteredWorkOrders.filter((o) => o.status === 'Concluída').length;
    const atrasadas = filteredWorkOrders.filter((o) => isOSOverdue(o)).length;
    const noPrazo = Math.max(0, totalOS - atrasadas);
    const onTimePct = totalOS > 0 ? Math.round((noPrazo / totalOS) * 100) : 100;
    const osDonePct = totalOS > 0 ? Math.round((concluidas / totalOS) * 100) : 0;

    // Tempo produtivo vs pausas
    let productiveMs = 0;
    let pauseMs = 0;
    filteredTimeLogs.forEach((log) => {
      const m = getTimeLogMetrics(log);
      productiveMs += m.productiveMs;
      pauseMs += m.pauseMs;
    });
    const totalTrackedMs = productiveMs + pauseMs;
    const efficiencyPct =
      totalTrackedMs > 0 ? Math.round((productiveMs / totalTrackedMs) * 100) : 100;

    // Financeiro
    const entradas = filteredFinancial
      .filter((f) => f.type === 'Entrada')
      .reduce((s, f) => s + f.amount, 0);
    const saidas = filteredFinancial
      .filter((f) => f.type === 'Saída')
      .reduce((s, f) => s + f.amount, 0);
    const aReceber = filteredFinancial
      .filter((f) => f.type === 'Entrada' && f.status !== 'Pago')
      .reduce((s, f) => s + f.amount, 0);
    const contasAtrasadas = filteredFinancial.filter(
      (f) => f.type === 'Saída' && f.status === 'Atrasado'
    ).length;
    const totalBills = filteredFinancial.filter((f) => f.type === 'Saída').length;
    const paidBills = filteredFinancial.filter(
      (f) => f.type === 'Saída' && f.status === 'Pago'
    ).length;
    const financeHealthPct =
      totalBills > 0 ? Math.round((paidBills / totalBills) * 100) : 100;
    const saldo = entradas - saidas;
    const marginPct = entradas > 0 ? Math.max(0, Math.min(100, Math.round((saldo / entradas) * 100))) : 0;

    // Máquinas
    const totalMachines = state.machines.length;
    const activeMachines = state.machines.filter(
      (m) => m.status === 'Em uso' || m.status === 'Disponível'
    ).length;
    const machinesInUse = state.machines.filter((m) => m.status === 'Em uso').length;

    // Estoque
    const totalItems = state.inventoryItems.length;
    const criticalStock = state.inventoryItems.filter(
      (i) => i.currentStock <= (i.criticalStock ?? Math.max(1, Math.floor(i.minStock * 0.5)))
    ).length;
    const lowStock = state.inventoryItems.filter((i) => i.currentStock <= i.minStock).length;
    const stockHealthyPct =
      totalItems > 0 ? Math.round(((totalItems - lowStock) / totalItems) * 100) : 100;

    // RH / Ponto
    const activeOps = state.operators.filter((o) => o.status === 'Ativo').length;
    const tsTotal = filteredTimesheets.length;
    const tsAbsences = filteredTimesheets.filter((r) => r.absence).length;
    const hrPresencePct =
      tsTotal > 0 ? Math.round(((tsTotal - tsAbsences) / tsTotal) * 100) : 100;

    const totalOwnerAlerts = atrasadas + criticalStock + contasAtrasadas;

    return {
      totalOS,
      abertas,
      emProducao,
      pausadas,
      concluidas,
      atrasadas,
      noPrazo,
      onTimePct,
      osDonePct,
      productiveMs,
      pauseMs,
      efficiencyPct,
      entradas,
      saidas,
      aReceber,
      contasAtrasadas,
      financeHealthPct,
      saldo,
      marginPct,
      totalMachines,
      activeMachines,
      machinesInUse,
      totalItems,
      criticalStock,
      lowStock,
      stockHealthyPct,
      activeOps,
      hrPresencePct,
      totalOwnerAlerts,
    };
  }, [
    filteredWorkOrders,
    filteredTimeLogs,
    filteredFinancial,
    filteredTimesheets,
    state.machines,
    state.inventoryItems,
    state.operators,
  ]);

  // 1. Barras verdes de volume de OS por status/prioridade (visual limpo estilo "Steps")
  const productionBars = useMemo(() => {
    const buckets = [
      { label: 'Abert.', val: metrics.abertas },
      { label: 'Prod.', val: metrics.emProducao },
      { label: 'Paus.', val: metrics.pausadas },
      { label: 'Concl.', val: metrics.concluidas },
      { label: 'Prazo', val: metrics.noPrazo },
      { label: 'Atras.', val: metrics.atrasadas },
      { label: 'Total', val: metrics.totalOS },
    ];
    const max = Math.max(1, ...buckets.map((b) => b.val));
    return buckets.map((b) => ({
      ...b,
      pct: b.val > 0 ? Math.max(18, Math.round((b.val / max) * 100)) : 8,
    }));
  }, [metrics]);

  // 2. Curva suave de fluxo financeiro mensal (estilo "Heart Rate" coral)
  const cashflowWave = useMemo(() => {
    const map = new Map<string, number>();
    filteredFinancial.forEach((f) => {
      const k = f.date.slice(0, 7);
      const delta = f.type === 'Entrada' ? f.amount : -f.amount;
      map.set(k, (map.get(k) || 0) + delta);
    });
    const sorted = Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-8);

    if (sorted.length < 2) {
      return {
        line: 'M 0 36 C 55 24, 110 40, 165 20 C 195 14, 210 22, 220 18',
        area: 'M 0 36 C 55 24, 110 40, 165 20 C 195 14, 210 22, 220 18 L 220 48 L 0 48 Z',
        pts: [],
      };
    }

    const vals = sorted.map((x) => x[1]);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);

    const pts = sorted.map(([month, val], idx) => {
      const x = Math.round((idx / (sorted.length - 1)) * 220);
      const y = Math.round(40 - ((val - minV) / span) * 30);
      return { x, y, month, val };
    });

    let line = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = Math.round((prev.x + curr.x) / 2);
      line += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    return { line, area: `${line} L 220 48 L 0 48 Z`, pts };
  }, [filteredFinancial]);

  // 3. Barras lilás de produtividade por máquina/operador (estilo "Sleep" da referência)
  const shopfloorBars = useMemo(() => {
    const byOp = state.operators.slice(0, 8).map((op) => {
      const ms = filteredTimeLogs
        .filter((t) => t.operatorId === op.id)
        .reduce((sum, log) => sum + getTimeLogMetrics(log).productiveMs, 0);
      return {
        label: op.name.split(' ')[0],
        hours: Number((ms / 3600000).toFixed(1)),
      };
    });
    const maxH = Math.max(1, ...byOp.map((b) => b.hours));
    return byOp.map((b) => ({
      ...b,
      pct: b.hours > 0 ? Math.max(20, Math.round((b.hours / maxH) * 100)) : 12,
    }));
  }, [state.operators, filteredTimeLogs]);

  // 4. Barras de atenção do dono (OS atrasadas, Estoque crítico, Estoque baixo, Contas atrasadas)
  const alertBars = useMemo(() => {
    const items = [
      { label: 'OS Atras.', val: metrics.atrasadas, to: '/admin/ordens-servico', color: 'from-rose-600 to-rose-400' },
      { label: 'Crítico', val: metrics.criticalStock, to: '/admin/estoque', color: 'from-amber-600 to-amber-400' },
      { label: 'Repor', val: metrics.lowStock, to: '/admin/estoque', color: 'from-orange-500 to-amber-300' },
      { label: 'Contas', val: metrics.contasAtrasadas, to: '/admin/financeiro', color: 'from-violet-600 to-indigo-400' },
      { label: 'Pausad.', val: metrics.pausadas, to: '/admin/apontamentos', color: 'from-emerald-600 to-teal-400' },
    ];
    const max = Math.max(1, ...items.map((i) => i.val));
    return items.map((i) => ({
      ...i,
      pct: i.val > 0 ? Math.max(24, Math.round((i.val / max) * 100)) : 10,
    }));
  }, [metrics]);

  // Saudação dinâmica por horário
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'BOM DIA, GESTOR';
    if (h < 18) return 'BOA TARDE, GESTOR';
    return 'BOA NOITE, GESTOR';
  }, []);

  // Ring SVG offsets
  const healthOffset = 251.2 - (251.2 * Math.min(100, metrics.onTimePct)) / 100;
  const marginOffset = 175.9 - (175.9 * Math.min(100, metrics.marginPct)) / 100;
  const effOffset = 150.8 - (150.8 * Math.min(100, metrics.efficiencyPct)) / 100;

  // Controles concentrados no Header principal (zero subheader!)
  const headerControls = (
    <>
      <button
        type="button"
        onClick={() => navigate('/admin/relatorios')}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
      >
        <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
        <span className="hidden sm:inline">Relatórios</span>
      </button>
      <button
        type="button"
        onClick={() => navigate('/admin/ordens-servico/nova')}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition"
      >
        <Plus className="w-3.5 h-3.5" />
        Nova OS
      </button>
    </>
  );

  return (
    <div className="space-y-2.5">
      {headerEl && createPortal(headerControls, headerEl)}

      {/* ================================================================= */}
      {/* LINHA 1: HERO EXECUTIVO (8 COLS) + SAÚDE OPERACIONAL (4 COLS)     */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <div className="lg:col-span-8 relative rounded-2xl overflow-hidden shadow-sm border border-slate-200/80 min-h-[150px] flex flex-col justify-between p-4 text-white">
          <img
            src="/cnc-hero-banner.jpg"
            alt="M.André Tools Ferramentaria"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#041129]/95 via-[#072146]/85 to-[#065f46]/50" />

          <div className="relative z-10 max-w-xl space-y-1">
            <div className="text-[10px] font-bold tracking-widest text-emerald-300 uppercase">
              {greeting} · M.ANDRÉ TOOLS
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
              Controle total da sua ferramentaria.
            </h1>
            <p className="text-xs text-slate-200/90">
              {metrics.emProducao} OS em produção · {metrics.machinesInUse}/{metrics.totalMachines}{' '}
              máquinas em operação · Saldo líquido{' '}
              <strong className="text-emerald-300">{formatCurrency(metrics.saldo)}</strong>.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 pt-2.5">
            <button
              type="button"
              onClick={() => navigate('/admin/ordens-servico')}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-slate-900 hover:bg-emerald-50 text-xs font-bold shadow-sm transition"
            >
              Ver Ordens de Serviço
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/rh')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/20 text-white text-xs font-bold transition"
            >
              Painel de RH
            </button>
          </div>
        </div>

        {/* Saúde Operacional (Anel Circular Verde + 4 KPIs) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold text-slate-900">Saúde Operacional</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              Tempo Real
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 my-1">
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="9" />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray="251.2"
                  strokeDashoffset={healthOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 mb-0.5" />
                <span className="text-lg font-extrabold text-slate-900 leading-none">
                  {metrics.onTimePct}%
                </span>
                <span className="text-[9px] text-slate-500 font-semibold mt-0.5">No Prazo</span>
              </div>
            </div>

            <div className="flex-1 space-y-1.5 text-[11px] min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <ClipboardList className="w-3 h-3" />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="font-bold text-slate-800 truncate">Ordens</div>
                  <div className="text-[10px] text-slate-500">
                    {metrics.concluidas}/{metrics.totalOS} concluídas
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Wallet className="w-3 h-3" />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="font-bold text-slate-800 truncate">Caixa</div>
                  <div className="text-[10px] text-slate-500">
                    {formatCurrency(metrics.saldo)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Cpu className="w-3 h-3" />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="font-bold text-slate-800 truncate">Máquinas</div>
                  <div className="text-[10px] text-slate-500">
                    {metrics.activeMachines}/{metrics.totalMachines} operacionais
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Users className="w-3 h-3" />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="font-bold text-slate-800 truncate">Equipe</div>
                  <div className="text-[10px] text-slate-500">
                    {metrics.activeOps} ativos · {metrics.hrPresencePct}% pres.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 2: 3 CARDS VISUAIS (PRODUÇÃO | FLUXO CAIXA | FATURAMENTO)   */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {/* Card 1: Produção & OS (Barras Verdes) */}
        <div
          onClick={() => navigate('/admin/ordens-servico')}
          className="bg-white rounded-2xl border border-slate-200/80 hover:border-emerald-300 shadow-xs p-3.5 flex flex-col justify-between gap-2 cursor-pointer transition"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ClipboardList className="w-3.5 h-3.5" />
              </span>
              Ordens de Serviço
            </span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              +{metrics.concluidas} prontas
            </span>
          </div>

          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 leading-none">
              {metrics.emProducao + metrics.abertas}
            </span>
            <span className="text-xs text-slate-400 font-semibold">/ {metrics.totalOS} OS</span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 items-end h-14 pt-1">
            {productionBars.map((b) => (
              <div key={b.label} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="w-2.5 bg-emerald-50 rounded-full h-10 flex items-end overflow-hidden">
                  <div
                    className="w-full rounded-full bg-gradient-to-t from-emerald-600 to-emerald-400"
                    style={{ height: `${b.pct}%` }}
                    title={`${b.label}: ${b.val}`}
                  />
                </div>
                <span className="text-[9px] font-semibold text-slate-400">{b.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Fluxo Financeiro (Curva Suave Coral/Verde) */}
        <div
          onClick={() => navigate('/admin/financeiro')}
          className="bg-white rounded-2xl border border-slate-200/80 hover:border-rose-300 shadow-xs p-3.5 flex flex-col justify-between gap-2 cursor-pointer transition"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <Activity className="w-3.5 h-3.5" />
              </span>
              Saldo em Caixa
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                metrics.saldo >= 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {metrics.marginPct}% margem
            </span>
          </div>

          <div>
            <div
              className={`text-2xl font-extrabold leading-none ${
                metrics.saldo >= 0 ? 'text-slate-900' : 'text-red-600'
              }`}
            >
              {formatCurrency(metrics.saldo)}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Tendência líquida mensal</div>
          </div>

          <svg viewBox="0 0 220 48" className="w-full h-11 overflow-visible">
            <defs>
              <linearGradient id="dashWaveGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path d={cashflowWave.area} fill="url(#dashWaveGrad)" />
            <path
              d={cashflowWave.line}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {cashflowWave.pts.map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r="2.4"
                fill="#fff"
                stroke="#f43f5e"
                strokeWidth="1.8"
              />
            ))}
          </svg>
        </div>

        {/* Card 3: Receita & Custos (Barra + Donut Âmbar + 3 Pílulas) */}
        <div
          onClick={() => navigate('/admin/financeiro')}
          className="bg-white rounded-2xl border border-slate-200/80 hover:border-amber-300 shadow-xs p-3.5 flex flex-col justify-between gap-2 cursor-pointer transition"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <span className="w-6 h-6 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5" />
                </span>
                Receita vs. Custos
              </div>
              <div className="text-xl font-extrabold text-slate-900 mt-1.5 leading-none">
                {formatCurrency(metrics.entradas)}
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500"
                  style={{ width: `${Math.max(12, metrics.marginPct)}%` }}
                />
              </div>
            </div>

            <div className="relative w-14 h-14 shrink-0">
              <svg viewBox="0 0 70 70" className="w-full h-full -rotate-90">
                <circle cx="35" cy="35" r="28" fill="none" stroke="#f1f5f9" strokeWidth="7" />
                <circle
                  cx="35"
                  cy="35"
                  r="28"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray="175.9"
                  strokeDashoffset={marginOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] font-extrabold text-slate-900 leading-none">
                  {metrics.marginPct}%
                </span>
                <span className="text-[7.5px] text-slate-400">margem</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <div className="rounded-lg bg-emerald-50/70 border border-emerald-100 px-2 py-1">
              <span className="text-[9px] font-bold text-emerald-700 block">Entradas</span>
              <span className="text-[10.5px] font-extrabold text-slate-900 truncate block">
                {formatCurrency(metrics.entradas)}
              </span>
            </div>
            <div className="rounded-lg bg-rose-50/70 border border-rose-100 px-2 py-1">
              <span className="text-[9px] font-bold text-rose-700 block">Saídas</span>
              <span className="text-[10.5px] font-extrabold text-slate-900 truncate block">
                {formatCurrency(metrics.saidas)}
              </span>
            </div>
            <div className="rounded-lg bg-amber-50/70 border border-amber-100 px-2 py-1">
              <span className="text-[9px] font-bold text-amber-700 block">A Receber</span>
              <span className="text-[10.5px] font-extrabold text-slate-900 truncate block">
                {formatCurrency(metrics.aReceber)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 3: 3 CARDS DECISÓRIOS (EFICIÊNCIA | ALERTAS | PROGRESSO)    */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Card 1 (5 cols): Eficiência de Chão de Fábrica (estilo Sleep Score) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <span className="w-6 h-6 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5" />
                </span>
                Eficiência de Chão de Fábrica
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1 leading-none">
                {formatDurationCompact(metrics.productiveMs)}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Horas produtivas apontadas</div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative w-12 h-12 shrink-0">
                <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90">
                  <circle cx="30" cy="30" r="24" fill="none" stroke="#e2e8f0" strokeWidth="6" />
                  <circle
                    cx="30"
                    cy="30"
                    r="24"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="150.8"
                    strokeDashoffset={effOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-slate-900">
                  {metrics.efficiencyPct}
                </div>
              </div>
              <div className="text-xs leading-tight hidden sm:block">
                <div className="font-extrabold text-slate-900">Índice</div>
                <div className="text-[10px] text-emerald-600 font-bold">
                  {metrics.efficiencyPct >= 80 ? 'Excelente' : 'Atenção'}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-3 items-end">
            <div className="col-span-7 flex items-end gap-1.5 h-16">
              {shopfloorBars.map((b) => (
                <div
                  key={b.label}
                  className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                >
                  <div className="w-full bg-violet-100 rounded-md h-12 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-gradient-to-t from-violet-600 to-indigo-400 rounded-md"
                      style={{ height: `${b.pct}%` }}
                      title={`${b.label}: ${b.hours}h`}
                    />
                  </div>
                  <span className="text-[9px] font-semibold text-slate-400 truncate max-w-full">
                    {b.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="col-span-5 space-y-1 text-[10.5px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Produtivo</span>
                <strong className="text-slate-900">
                  {formatDurationCompact(metrics.productiveMs)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pausas</span>
                <strong className="text-amber-700">
                  {formatDurationCompact(metrics.pauseMs)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">OS Prazo</span>
                <strong className="text-emerald-700">{metrics.noPrazo}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Atrasadas</span>
                <strong className="text-rose-600">{metrics.atrasadas}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2 (3.5 cols -> 3 cols): Atenção do Dono (Alertas Visuais) */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-3.5 h-3.5" />
              </span>
              Atenção do Dono
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-2xl font-extrabold text-slate-900 leading-none">
                {metrics.totalOwnerAlerts}
              </span>
              <span className="text-[11px] text-slate-400 font-semibold ml-1">alertas</span>
            </div>
            <span className="text-[10px] text-slate-500 text-right leading-tight">
              {metrics.totalOwnerAlerts === 0
                ? 'Operação 100% sob controle.'
                : 'Clique nas barras para agir.'}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 items-end h-16">
            {alertBars.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => navigate(a.to)}
                className="flex flex-col items-center gap-1 h-full justify-end group"
                title={`${a.label}: ${a.val}`}
              >
                <div className="w-3 bg-slate-100 rounded-full h-11 flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded-full bg-gradient-to-t ${a.color} group-hover:opacity-85 transition`}
                    style={{ height: `${a.pct}%` }}
                  />
                </div>
                <span className="text-[8.5px] font-semibold text-slate-500 truncate max-w-full">
                  {a.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Card 3 (4 cols): Progresso por Área (estilo Weekly Progress) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-900">Desempenho por Área</h3>
            <button
              type="button"
              onClick={() => navigate('/admin/relatorios')}
              className="text-[10px] font-bold text-blue-600 hover:underline"
            >
              Ver tudo →
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {[
              {
                label: 'Entregas OS',
                pct: metrics.onTimePct,
                bar: 'bg-emerald-500',
                iconBg: 'bg-emerald-50 text-emerald-600',
                icon: CheckCircle2,
                to: '/admin/ordens-servico',
              },
              {
                label: 'Estoque OK',
                pct: metrics.stockHealthyPct,
                bar: 'bg-amber-500',
                iconBg: 'bg-amber-50 text-amber-600',
                icon: Boxes,
                to: '/admin/estoque',
              },
              {
                label: 'Assiduidade RH',
                pct: metrics.hrPresencePct,
                bar: 'bg-violet-500',
                iconBg: 'bg-violet-50 text-violet-600',
                icon: Users,
                to: '/admin/rh',
              },
              {
                label: 'Contas Pagas',
                pct: metrics.financeHealthPct,
                bar: 'bg-blue-500',
                iconBg: 'bg-blue-50 text-blue-600',
                icon: Wallet,
                to: '/admin/financeiro',
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.label}
                  type="button"
                  onClick={() => navigate(row.to)}
                  className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 rounded-lg p-0.5 transition"
                >
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${row.iconBg}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-[11px] mb-0.5">
                      <span className="font-bold text-slate-700 truncate">{row.label}</span>
                      <span className="font-extrabold text-slate-900">{row.pct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.bar}`}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 4: 3 ATALHOS EXECUTIVOS + ASSINATURA                        */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-center">
        <button
          type="button"
          onClick={() => navigate('/admin/ordens-servico/nova')}
          className="bg-white hover:border-emerald-400 rounded-2xl border border-slate-200/80 shadow-xs p-3 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Plus className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">Nova Ordem de Serviço</div>
              <div className="text-[10px] text-slate-500 truncate">Abrir OS e peças</div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/financeiro')}
          className="bg-white hover:border-amber-400 rounded-2xl border border-slate-200/80 shadow-xs p-3 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">Acompanhar Financeiro</div>
              <div className="text-[10px] text-slate-500 truncate">Entradas, saídas e margens</div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/rh')}
          className="bg-white hover:border-blue-400 rounded-2xl border border-slate-200/80 shadow-xs p-3 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">RH &amp; Espelho de Ponto</div>
              <div className="text-[10px] text-slate-500 truncate">Presença, turnos e folha</div>
            </div>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        <div className="hidden lg:flex flex-col items-end justify-center px-3 text-right">
          <span className="text-xs font-extrabold italic text-slate-700">
            Precisão industrial.
          </span>
          <span className="text-[11px] font-semibold text-emerald-700">
            Decisões em tempo real.
          </span>
        </div>
      </div>
    </div>
  );
};
