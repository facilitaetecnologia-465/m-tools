import React, { useMemo } from 'react';
import {
  Users,
  Clock,
  Timer,
  AlertTriangle,
  Wallet,
  Upload,
  CheckCircle2,
  Calendar,
  TrendingUp,
  ChevronRight,
  Clock3,
  FileText,
  Award,
  ClipboardCheck,
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { Operator, TimesheetRecord, WorkShift } from '../../types';
import { formatCurrency, formatHoursDecimal } from '../../utils/format';

export interface EmployeePayrollSummary {
  badge: string;
  employeeName: string;
  operator?: Operator;
  shift?: WorkShift;
  daysWorked: number;
  absences: number;
  lateCount: number;
  lateMinutesTotal: number;
  inconsistentCount: number;
  totalHours: number;
  overtimeHours: number;
  normalHours: number;
  salaryRate: number;
  overtimePct: number;
  overtimeRate: number;
  normalPay: number;
  overtimePay: number;
  totalToReceive: number;
}

interface HRDashboardOverviewProps {
  monthFilter: string;
  operators: Operator[];
  workShifts: WorkShift[];
  monthRecords: TimesheetRecord[];
  employeeSummaries: EmployeePayrollSummary[];
  kpis: {
    totalHours: number;
    totalOvertime: number;
    totalOvertimeCost: number;
    totalAbsences: number;
    totalLateCount: number;
    totalLateMinutes: number;
    totalInconsistent: number;
    totalPayroll: number;
    presenceRate: number;
  };
  onNavigateTab: (
    tab:
      | 'visao-geral'
      | 'ponto-individual'
      | 'colaboradores'
      | 'turnos'
      | 'pagamentos'
      | 'importacao'
  ) => void;
  onOpenEmployeeTimesheet: (badge: string) => void;
}

const DONUT_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#06b6d4'];

export const HRDashboardOverview: React.FC<HRDashboardOverviewProps> = ({
  monthFilter,
  operators,
  workShifts,
  monthRecords,
  employeeSummaries,
  kpis,
  onNavigateTab,
  onOpenEmployeeTimesheet,
}) => {
  const activeOpsCount = useMemo(
    () => operators.filter((o) => o.status === 'Ativo').length,
    [operators]
  );

  // 1. Mini barras verdes de horas trabalhadas por dia (últimos 14 dias com registro no mês)
  const dailyHeadcountBars = useMemo(() => {
    const map = new Map<string, number>();
    monthRecords.forEach((r) => {
      if (!r.absence) {
        map.set(r.date, (map.get(r.date) || 0) + r.workedHours);
      }
    });
    const sorted = Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14);
    const maxVal = Math.max(1, ...sorted.map((x) => x[1]));
    return sorted.map(([date, hours]) => ({
      date,
      hours,
      pct: Math.max(18, Math.round((hours / maxVal) * 100)),
    }));
  }, [monthRecords]);

  // 2. Curva suave de horas extras ao longo do mês (SVG path real)
  const overtimeWave = useMemo(() => {
    const map = new Map<string, number>();
    monthRecords.forEach((r) => {
      if (!r.absence) {
        map.set(r.date, (map.get(r.date) || 0) + r.overtimeHours);
      }
    });
    const sorted = Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-10);
    if (sorted.length < 2) {
      return { line: 'M 0 38 L 220 38', area: 'M 0 38 L 220 38 L 220 48 L 0 48 Z', pts: [] };
    }
    const maxVal = Math.max(1, ...sorted.map((x) => x[1]));
    const pts = sorted.map(([, val], idx) => {
      const x = Math.round((idx / (sorted.length - 1)) * 220);
      const y = Math.round(40 - (val / maxVal) * 32);
      return { x, y, val };
    });
    let line = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = Math.round((prev.x + curr.x) / 2);
      line += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    const area = `${line} L 220 48 L 0 48 Z`;
    return { line, area, pts };
  }, [monthRecords]);

  // 3. Média diária de horas por dia da semana (Seg..Dom) — estilo "Escala de Turnos"
  const weekdayAverages = useMemo(() => {
    const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    const sums = [0, 0, 0, 0, 0, 0, 0];
    const counts = [0, 0, 0, 0, 0, 0, 0];

    monthRecords.forEach((r) => {
      if (r.absence || r.workedHours <= 0) return;
      const [y, m, d] = r.date.split('-').map(Number);
      const jsDow = new Date(y, m - 1, d).getDay(); // 0=Dom..6=Sáb
      const idx = (jsDow + 6) % 7; // 0=Seg..6=Dom
      sums[idx] += r.workedHours;
      counts[idx] += 1;
    });

    const avgs = sums.map((s, i) => (counts[i] > 0 ? s / counts[i] : 0));
    const maxAvg = Math.max(8, ...avgs);
    const totalDays = counts.reduce((a, b) => a + b, 0);
    const overallAvg =
      totalDays > 0 ? sums.reduce((a, b) => a + b, 0) / totalDays : 0;

    return {
      overallAvg,
      bars: labels.map((label, i) => ({
        label,
        avg: avgs[i],
        pct: avgs[i] > 0 ? Math.max(18, Math.round((avgs[i] / maxAvg) * 100)) : 8,
      })),
    };
  }, [monthRecords]);

  // 4. Distribuição de horas/colaboradores por setor (Donut)
  const sectorDistribution = useMemo(() => {
    const map = new Map<string, number>();
    employeeSummaries.forEach((s) => {
      const sector = s.operator?.sector || 'Produção';
      const weight = s.totalHours > 0 ? s.totalHours : 1;
      map.set(sector, (map.get(sector) || 0) + weight);
    });
    const total = Array.from(map.values()).reduce((a, b) => a + b, 0) || 1;
    return Array.from(map.entries()).map(([name, value]) => ({
      name,
      value: Number(value.toFixed(1)),
      pct: Math.round((value / total) * 100),
    }));
  }, [employeeSummaries]);

  // 5. Barras verdes por colaborador (Progresso / Horas no mês)
  const employeeProgressBars = useMemo(() => {
    const maxH = Math.max(1, ...employeeSummaries.map((s) => s.totalHours));
    return employeeSummaries.slice(0, 6).map((s) => ({
      badge: s.badge,
      shortName: s.employeeName.split(' ')[0],
      hours: s.totalHours,
      pct: s.totalHours > 0 ? Math.max(16, Math.round((s.totalHours / maxH) * 100)) : 10,
    }));
  }, [employeeSummaries]);

  const totalPendingAlerts =
    kpis.totalInconsistent + kpis.totalAbsences + kpis.totalLateCount;

  const punctualityPct = useMemo(() => {
    const workedDays = employeeSummaries.reduce((a, s) => a + s.daysWorked, 0);
    if (workedDays === 0) return 100;
    return Math.max(0, Math.round(((workedDays - kpis.totalLateCount) / workedDays) * 100));
  }, [employeeSummaries, kpis.totalLateCount]);

  // Cálculos dos anéis SVG
  const presenceRingOffset = 251.2 - (251.2 * Math.min(100, kpis.presenceRate)) / 100;
  const punctualityRingOffset = 175.9 - (175.9 * Math.min(100, punctualityPct)) / 100;

  return (
    <div className="space-y-2.5">
      {/* ================================================================= */}
      {/* LINHA 1: HERO BANNER (2/3) + ASSIDUIDADE DO MÊS (1/3)             */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Hero Card fotográfico inspirado na referência */}
        <div className="lg:col-span-8 relative rounded-2xl overflow-hidden shadow-sm border border-slate-200/80 min-h-[146px] flex flex-col justify-between p-4 text-white">
          <img
            src="/cnc-hero-banner.jpg"
            alt="M.André Tools"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#041129]/95 via-[#072146]/85 to-[#065f46]/55" />

          <div className="relative z-10 max-w-xl space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-semibold text-emerald-200 border border-white/15">
              Gestão de Pessoas · Competência {monthFilter.slice(5, 7)}/{monthFilter.slice(0, 4)}
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
              Grandes resultados começam com pessoas.
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90">
              {activeOpsCount} colaborador(es) ativo(s) · {workShifts.length} turno(s) configurado(s) ·{' '}
              {monthRecords.length > 0
                ? `${monthRecords.length} diárias sincronizadas no SQLite.`
                : 'Pronto para importar o arquivo AGL_001.TXT do relógio.'}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 pt-3">
            <button
              type="button"
              onClick={() => onNavigateTab('ponto-individual')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-slate-900 hover:bg-emerald-50 text-xs font-bold shadow-sm transition"
            >
              Ver Ponto Individual
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('importacao')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500/90 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar AGL_001.TXT
            </button>
          </div>
        </div>

        {/* Card Direito: Assiduidade / Objetivo do Mês com Donut Verde */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Assiduidade do Mês</h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              {monthFilter.slice(5, 7)}/{monthFilter.slice(0, 4)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 my-2">
            {/* SVG Circular Ring */}
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="9"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray="251.2"
                  strokeDashoffset={presenceRingOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <Award className="w-3.5 h-3.5 text-emerald-600 mb-0.5" />
                <span className="text-lg font-extrabold text-slate-900 leading-none">
                  {Math.round(kpis.presenceRate)}%
                </span>
                <span className="text-[9px] text-slate-500 font-semibold mt-0.5">Presença</span>
              </div>
            </div>

            {/* 3 Métricas Rápidas */}
            <div className="flex-1 space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
                <div className="leading-tight">
                  <div className="font-bold text-slate-800">Horas Equipe</div>
                  <div className="text-[11px] text-slate-500">
                    {formatHoursDecimal(kpis.totalHours)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Timer className="w-3.5 h-3.5" />
                </span>
                <div className="leading-tight">
                  <div className="font-bold text-slate-800">Horas Extras</div>
                  <div className="text-[11px] text-slate-500">
                    {formatHoursDecimal(kpis.totalOvertime)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                </span>
                <div className="leading-tight">
                  <div className="font-bold text-slate-800">Faltas / Atrasos</div>
                  <div className="text-[11px] text-slate-500">
                    {kpis.totalAbsences} falta(s) · {kpis.totalLateCount} atraso(s)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 2: 3 CARDS KPI BENTO COM MINI-GRÁFICOS                      */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {/* Card 1: Colaboradores Ativos + Mini barras verdes */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between gap-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </span>
            Colaboradores Ativos
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-3xl font-extrabold text-slate-900 leading-none">
                {activeOpsCount}
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                {workShifts.length} turno(s)
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {operators.length} cadastrado(s) no SQLite
              </div>
            </div>

            {/* Sparkline de barras verticais arredondadas */}
            <div className="flex items-end gap-1 h-14 flex-1 justify-end max-w-[170px]">
              {(dailyHeadcountBars.length > 0
                ? dailyHeadcountBars
                : [30, 45, 55, 40, 65, 75, 60, 80, 70, 90].map((pct, i) => ({
                    date: String(i),
                    hours: 0,
                    pct,
                  }))
              ).map((b) => (
                <div
                  key={b.date}
                  title={b.hours > 0 ? `${b.date}: ${formatHoursDecimal(b.hours)}` : undefined}
                  className="w-2 rounded-full bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all"
                  style={{ height: `${b.pct}%` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Horas Extras & Custo + Curva suave coral */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <Timer className="w-3.5 h-3.5" />
              </span>
              Horas Extras no Mês
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
              {formatCurrency(kpis.totalOvertimeCost)}
            </span>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-3xl font-extrabold text-slate-900 leading-none">
                {formatHoursDecimal(kpis.totalOvertime)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Adicional de extras acumulado</div>
            </div>
          </div>

          <svg viewBox="0 0 220 48" className="w-full h-11 overflow-visible">
            <defs>
              <linearGradient id="hrCoralGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path d={overtimeWave.area} fill="url(#hrCoralGrad)" />
            <path
              d={overtimeWave.line}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {overtimeWave.pts.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="2.6" fill="#fff" stroke="#f43f5e" strokeWidth="1.8" />
            ))}
          </svg>
        </div>

        {/* Card 3: Pontualidade & Ponto no Mês + Donut Âmbar/Verde */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <span className="w-6 h-6 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </span>
            Pontualidade &amp; Registro
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-3xl font-extrabold text-slate-900 leading-none">
                {formatHoursDecimal(kpis.totalHours)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {kpis.totalLateMinutes} min de atraso no mês
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 mt-2.5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500"
                  style={{ width: `${punctualityPct}%` }}
                />
              </div>
            </div>

            <div className="relative w-16 h-16 shrink-0">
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
                  strokeDashoffset={punctualityRingOffset}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-slate-900">
                {punctualityPct}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 3: 4 CARDS ANALÍTICOS (ESCALA, PENDÊNCIAS, FOLHA, SETORES)  */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {/* 1. Escala de Turnos (Média diária Seg..Dom em barras lilás/índigo) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <span className="w-6 h-6 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                <Clock3 className="w-3.5 h-3.5" />
              </span>
              Escala de Turnos
            </div>
            <span className="px-1.5 py-0.5 rounded-full bg-violet-50 text-violet-700 text-[10px] font-bold">
              Média real
            </span>
          </div>

          <div>
            <div className="text-2xl font-extrabold text-slate-900">
              {formatHoursDecimal(weekdayAverages.overallAvg)}
            </div>
            <div className="text-[11px] text-slate-500">Tempo médio diário trabalhado</div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-1">
            {weekdayAverages.bars.map((b) => (
              <div key={b.label} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="w-full bg-violet-100 rounded-md h-14 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-gradient-to-t from-violet-500 to-indigo-400 rounded-md transition-all"
                    style={{ height: `${b.pct}%` }}
                    title={`${b.label}: ${formatHoursDecimal(b.avg)}`}
                  />
                </div>
                <span className="text-[9.5px] font-semibold text-slate-500">{b.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Pendências de Ponto (estilo Solicitações Pendentes) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <ClipboardCheck className="w-3.5 h-3.5" />
            </span>
            Ocorrências de Ponto
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-3xl font-extrabold text-slate-900 leading-none">
                {totalPendingAlerts}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Pontos de atenção no mês</div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>

          <div className="space-y-1.5 text-xs pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-orange-500" /> Batidas Ímpares
              </span>
              <span className="font-bold text-slate-900">{kpis.totalInconsistent}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> Atrasos
              </span>
              <span className="font-bold text-slate-900">{kpis.totalLateCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-red-500" /> Faltas
              </span>
              <span className="font-bold text-slate-900">{kpis.totalAbsences}</span>
            </div>
          </div>
        </div>

        {/* 3. Folha Estimada + Barras por Colaborador */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </span>
            Folha Estimada
          </div>

          <div>
            <div className="text-2xl font-extrabold text-emerald-700 leading-none">
              {formatCurrency(kpis.totalPayroll)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Base + Horas Extras no mês</div>
          </div>

          <div className="flex items-end justify-around gap-2 h-20 pt-1">
            {employeeProgressBars.map((emp) => (
              <button
                key={emp.badge}
                type="button"
                onClick={() => onOpenEmployeeTimesheet(emp.badge)}
                className="flex flex-col items-center gap-1 h-full justify-end group flex-1"
                title={`${emp.shortName}: ${formatHoursDecimal(emp.hours)}`}
              >
                <div className="w-full max-w-[22px] bg-emerald-50 rounded-full h-14 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-gradient-to-t from-emerald-600 to-teal-400 rounded-full group-hover:from-blue-600 group-hover:to-sky-400 transition-all"
                    style={{ height: `${emp.pct}%` }}
                  />
                </div>
                <span className="text-[9.5px] font-semibold text-slate-600 truncate max-w-full">
                  {emp.shortName}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 4. Distribuição por Setor (Donut Chart) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-2">
          <div className="text-xs font-bold text-slate-700">Distribuição por Setor</div>

          <div className="flex items-center gap-2">
            <div className="w-24 h-24 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sectorDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={26}
                    outerRadius={42}
                    paddingAngle={3}
                  >
                    {sectorDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `${v}h`} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex-1 space-y-1.5 text-[11px] min-w-0">
              {sectorDistribution.map((s, idx) => (
                <div key={s.name} className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="font-bold text-slate-900 shrink-0">{s.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 4: 4 CARDS DE ATALHO RÁPIDO (BASE DA REFERÊNCIA)            */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigateTab('ponto-individual')}
          className="bg-white hover:border-emerald-400 rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex items-center gap-3 text-left transition"
        >
          <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900">Calendário &amp; Ponto</div>
            <div className="text-[10px] text-slate-500 truncate">Presença e batidas diárias</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('turnos')}
          className="bg-white hover:border-amber-400 rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex items-center gap-3 text-left transition"
        >
          <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock3 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900">Turnos &amp; Escalas</div>
            <div className="text-[10px] text-slate-500 truncate">Horários e tolerância CLT</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('pagamentos')}
          className="bg-white hover:border-blue-400 rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex items-center gap-3 text-left transition"
        >
          <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900">Folha &amp; Pagamentos</div>
            <div className="text-[10px] text-slate-500 truncate">Holerite e envio ao Financeiro</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('importacao')}
          className="bg-emerald-50/90 hover:bg-emerald-100/80 rounded-2xl border border-emerald-200 shadow-xs p-3.5 flex items-center justify-between gap-2 text-left transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-950">Subir AGL_001.TXT</div>
              <div className="text-[10px] text-emerald-700 truncate">Sincronizar relógio</div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-emerald-700 shrink-0" />
        </button>
      </div>
    </div>
  );
};
