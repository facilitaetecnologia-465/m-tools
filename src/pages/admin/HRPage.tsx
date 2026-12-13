import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  Printer,
  Plus,
  Send,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TimesheetRecord } from '../../types';
import {
  exportToCSV,
  formatCurrency,
  formatDate,
  formatHoursDecimal,
} from '../../utils/format';
import { TimesheetPrintModal } from '../../components/print/TimesheetPrintModal';
import { Modal } from '../../components/ui/Modal';
import { HRCollaboratorsTab } from '../../components/hr/HRCollaboratorsTab';
import { HRShiftsTab } from '../../components/hr/HRShiftsTab';
import { HRImportTab } from '../../components/hr/HRImportTab';
import {
  EmployeePayrollSummary,
  HRDashboardOverview,
} from '../../components/hr/HRDashboardOverview';
import { HRIndividualView } from '../../components/hr/HRIndividualView';

type SubmoduleId =
  | 'visao-geral'
  | 'ponto-individual'
  | 'colaboradores'
  | 'turnos'
  | 'pagamentos'
  | 'importacao';

const VALID_SUBMODULES: SubmoduleId[] = [
  'visao-geral',
  'ponto-individual',
  'colaboradores',
  'turnos',
  'pagamentos',
  'importacao',
];

const MONTH_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function formatMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  const name = MONTH_PT[(m || 1) - 1] || 'Mês';
  return `${name}/${y}`;
}

function minutesFromTime(value: string): number | null {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function pairsFromRecord(rec?: { punches?: string[]; clockIn?: string; clockOut?: string }): { entry: string; exit: string }[] {
  const list = rec?.punches && rec.punches.length > 0
    ? rec.punches
    : [rec?.clockIn, rec?.clockOut].filter((v): v is string => Boolean(v));
  if (list.length === 0) {
    return [{ entry: '07:00', exit: '12:00' }, { entry: '13:00', exit: '17:00' }];
  }
  const pairs: { entry: string; exit: string }[] = [];
  for (let i = 0; i < list.length; i += 2) {
    pairs.push({ entry: list[i] || '', exit: list[i + 1] || '' });
  }
  return pairs;
}

function flattenPairs(pairs: { entry: string; exit: string }[]): string[] {
  const out: string[] = [];
  for (const p of pairs) {
    if (p.entry && /^\d{1,2}:\d{2}$/.test(p.entry.trim())) out.push(p.entry.trim());
    if (p.exit && /^\d{1,2}:\d{2}$/.test(p.exit.trim())) out.push(p.exit.trim());
  }
  return out;
}

function calculateBreakMinutes(punches: string[]): number {
  const values = punches.map(minutesFromTime).filter((v): v is number => v !== null);
  let total = 0;
  for (let i = 1; i + 1 < values.length; i += 2) {
    total += Math.max(0, values[i + 1] - values[i]);
  }
  return total;
}

export const HRPage: React.FC = () => {
  const {
    state,
    dateFilter,
    setDateFilter,
    matchesDateFilter,
    saveTimesheetRecord,
    deleteTimesheetRecord,
    addFinancialEntry,
    addToast,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const rawAba = searchParams.get('aba') as SubmoduleId | null;
  const submodule: SubmoduleId =
    rawAba && VALID_SUBMODULES.includes(rawAba) ? rawAba : 'visao-geral';

  const setSubmodule = (next: SubmoduleId) => {
    setSearchParams({ aba: next });
  };

  const [headerPortalEl, setHeaderPortalEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHeaderPortalEl(document.getElementById('admin-header-actions'));
  }, []);

  const [selectedBadge, setSelectedBadge] = useState<string>(
    state.operators[0]?.badge || ''
  );
  const [printTargetBadge, setPrintTargetBadge] = useState<string | null>(null);

  // Mês de referência para o Calendário Mensal e Impressão A4 (sincronizado com o filtro global do Header!)
  const latestTimesheetMonth = useMemo(() => {
    const dates = state.timesheetRecords.map((r) => r.date.slice(0, 7)).sort().reverse();
    return dates[0] || new Date().toISOString().slice(0, 7);
  }, [state.timesheetRecords]);

  const monthFilter = useMemo(() => {
    if (dateFilter.mode === 'month' && dateFilter.month) return dateFilter.month;
    if (dateFilter.mode === 'year' && dateFilter.year) {
      const matchInYear = state.timesheetRecords
        .map((r) => r.date.slice(0, 7))
        .filter((ym) => ym.startsWith(dateFilter.year!))
        .sort()
        .reverse()[0];
      return matchInYear || `${dateFilter.year}-01`;
    }
    if (dateFilter.mode === 'range' && dateFilter.startDate) {
      return dateFilter.startDate.slice(0, 7);
    }
    return latestTimesheetMonth;
  }, [dateFilter, state.timesheetRecords, latestTimesheetMonth]);

  const setMonthFilter = (nextMonth: string) => {
    setDateFilter({ mode: 'month', month: nextMonth });
  };

  // Modal de lançamento / edição manual de dia
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [dayForm, setDayForm] = useState<{
    id?: string;
    badge: string;
    date: string;
    pairs: { entry: string; exit: string }[];
    absence: boolean;
    notes: string;
  }>({
    badge: '',
    date: new Date().toISOString().slice(0, 10),
    pairs: [
      { entry: '07:00', exit: '12:00' },
      { entry: '13:00', exit: '17:00' },
    ],
    absence: false,
    notes: '',
  });

  const shiftMap = useMemo(
    () => new Map(state.workShifts.map((s) => [s.id, s])),
    [state.workShifts]
  );

  const monthRecords = useMemo(() => {
    if (dateFilter.mode === 'all') {
      // Em Ponto Individual mostra o mês mais recente no calendário; em Visão Geral/Folha mostra todos ou o período filtrado
      if (submodule === 'ponto-individual') {
        return state.timesheetRecords
          .filter((r) => r.date.startsWith(monthFilter))
          .sort((a, b) => b.date.localeCompare(a.date));
      }
      return [...state.timesheetRecords].sort((a, b) => b.date.localeCompare(a.date));
    }
    return state.timesheetRecords
      .filter((r) => matchesDateFilter(r.date))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.timesheetRecords, dateFilter.mode, matchesDateFilter, submodule, monthFilter]);

  const employeeSummaries = useMemo<EmployeePayrollSummary[]>(() => {
    const map = new Map<string, EmployeePayrollSummary>();

    state.operators.forEach((op) => {
      const rate = op.salaryHourlyRate ?? 30;
      const pct = op.contractType === 'PJ' ? 0 : (op.overtimePercentage ?? 50);
      map.set(op.badge, {
        badge: op.badge,
        employeeName: op.name,
        operator: op,
        shift: op.shiftId ? shiftMap.get(op.shiftId) : undefined,
        daysWorked: 0,
        absences: 0,
        lateCount: 0,
        lateMinutesTotal: 0,
        inconsistentCount: 0,
        totalHours: 0,
        overtimeHours: 0,
        normalHours: 0,
        salaryRate: rate,
        overtimePct: pct,
        overtimeRate: rate * (1 + pct / 100),
        normalPay: 0,
        overtimePay: 0,
        totalToReceive: 0,
      });
    });

    monthRecords.forEach((r) => {
      let item = map.get(r.badge);
      if (!item) {
        const op = state.operators.find(
          (o) =>
            o.badge === r.badge ||
            o.name.toLowerCase() === r.employeeName.toLowerCase()
        );
        const rate = op?.salaryHourlyRate ?? 30;
        const pct = op?.overtimePercentage ?? 50;
        item = {
          badge: r.badge,
          employeeName: op?.name || r.employeeName,
          operator: op,
          shift: op?.shiftId ? shiftMap.get(op.shiftId) : undefined,
          daysWorked: 0,
          absences: 0,
          lateCount: 0,
          lateMinutesTotal: 0,
          inconsistentCount: 0,
          totalHours: 0,
          overtimeHours: 0,
          normalHours: 0,
          salaryRate: rate,
          overtimePct: pct,
          overtimeRate: rate * (1 + pct / 100),
          normalPay: 0,
          overtimePay: 0,
          totalToReceive: 0,
        };
        map.set(r.badge, item);
      }

      if (r.absence) {
        item.absences += 1;
      } else {
        item.daysWorked += 1;
        item.totalHours += r.workedHours;
        const isPJ = item.operator?.contractType === 'PJ';
        item.overtimeHours += isPJ ? 0 : r.overtimeHours;
        if (!isPJ && (r.lateMinutes || 0) > 0) {
          item.lateCount += 1;
          item.lateMinutesTotal += r.lateMinutes || 0;
        }
        if (r.inconsistent) {
          item.inconsistentCount += 1;
        }
      }
    });

    return Array.from(map.values()).map((s) => {
      const normalHours = Math.max(0, s.totalHours - s.overtimeHours);
      const normalPay = normalHours * s.salaryRate;
      const overtimePay = s.overtimeHours * s.overtimeRate;
      return {
        ...s,
        normalHours,
        normalPay,
        overtimePay,
        totalToReceive: normalPay + overtimePay,
      };
    });
  }, [state.operators, monthRecords, shiftMap]);

  const kpis = useMemo(() => {
    const totalHours = employeeSummaries.reduce((acc, s) => acc + s.totalHours, 0);
    const totalOvertime = employeeSummaries.reduce((acc, s) => acc + s.overtimeHours, 0);
    const totalOvertimeCost = employeeSummaries.reduce((acc, s) => acc + s.overtimePay, 0);
    const totalAbsences = employeeSummaries.reduce((acc, s) => acc + s.absences, 0);
    const totalLateCount = employeeSummaries.reduce((acc, s) => acc + s.lateCount, 0);
    const totalLateMinutes = employeeSummaries.reduce((acc, s) => acc + s.lateMinutesTotal, 0);
    const totalInconsistent = employeeSummaries.reduce((acc, s) => acc + s.inconsistentCount, 0);
    const totalPayroll = employeeSummaries.reduce((acc, s) => acc + s.totalToReceive, 0);
    const totalDays = employeeSummaries.reduce((acc, s) => acc + s.daysWorked + s.absences, 0);
    const presenceRate =
      totalDays > 0 ? ((totalDays - totalAbsences) / totalDays) * 100 : 100;

    return {
      totalHours,
      totalOvertime,
      totalOvertimeCost,
      totalAbsences,
      totalLateCount,
      totalLateMinutes,
      totalInconsistent,
      totalPayroll,
      presenceRate,
    };
  }, [employeeSummaries]);

  const effectiveBadge = useMemo(() => {
    if (employeeSummaries.some((e) => e.badge === selectedBadge)) return selectedBadge;
    return employeeSummaries[0]?.badge || '';
  }, [employeeSummaries, selectedBadge]);

  const activeEmployeeSummary = useMemo(
    () => employeeSummaries.find((e) => e.badge === effectiveBadge),
    [employeeSummaries, effectiveBadge]
  );

  const individualRecords = useMemo(
    () => monthRecords.filter((r) => r.badge === effectiveBadge),
    [monthRecords, effectiveBadge]
  );

  const openEmployeeTimesheet = (badge: string) => {
    setSelectedBadge(badge);
    setSubmodule('ponto-individual');
  };

  const openNewDayModal = (presetDate?: string) => {
    setDayForm({
      badge: effectiveBadge || state.operators[0]?.badge || '',
      date: presetDate || `${monthFilter}-${String(new Date().getDate()).padStart(2, '0')}`,
      pairs: [
        { entry: '07:00', exit: '12:00' },
        { entry: '13:00', exit: '17:00' },
      ],
      absence: false,
      notes: '',
    });
    setDayModalOpen(true);
  };

  const openEditDayModal = (rec: TimesheetRecord) => {
    setDayForm({
      id: rec.id,
      badge: rec.badge,
      date: rec.date,
      pairs: pairsFromRecord(rec),
      absence: rec.absence,
      notes: rec.notes || '',
    });
    setDayModalOpen(true);
  };

  const dayPreview = useMemo(() => {
    const emp = employeeSummaries.find((s) => s.badge === dayForm.badge);
    const operator = emp?.operator;
    const isPJ = operator?.contractType === 'PJ';
    const shift = operator?.shiftId
      ? state.workShifts.find((item) => item.id === operator.shiftId)
      : state.workShifts[0];
    if (dayForm.absence) {
      return {
        isPJ,
        punches: [] as string[],
        clockIn: '',
        clockOut: '',
        workedHours: 0,
        breakMinutes: 0,
        overtimeHours: 0,
        lateMinutes: 0,
        inconsistent: false,
      };
    }
    const punches = flattenPairs(dayForm.pairs);
    const values = punches.map(minutesFromTime).filter((v): v is number => v !== null);
    let workedMinutes = 0;
    for (let i = 0; i + 1 < values.length; i += 2) {
      workedMinutes += Math.max(0, values[i + 1] - values[i]);
    }
    const breakMinutes = calculateBreakMinutes(punches);
    const workedHours = Math.round((workedMinutes / 60) * 100) / 100;
    const expectedDailyHours = shift ? shift.dailyHours : 8.8;
    const toleranceMinutes = shift ? shift.toleranceMinutes : 10;
    const extraMinutes = workedMinutes - Math.round(expectedDailyHours * 60);
    const overtimeHours =
      isPJ || extraMinutes <= toleranceMinutes ? 0 : Math.round((extraMinutes / 60) * 100) / 100;
    const shiftStart = shift?.startTime ? minutesFromTime(shift.startTime) : null;
    const firstMin = values.length > 0 ? values[0] : null;
    const diffLate = shiftStart !== null && firstMin !== null ? firstMin - shiftStart : 0;
    const lateMinutes = isPJ || diffLate <= toleranceMinutes ? 0 : diffLate;
    return {
      isPJ,
      punches,
      clockIn: punches[0] || '',
      clockOut: punches.length >= 2 ? punches[punches.length - 1] : '',
      workedHours,
      breakMinutes,
      overtimeHours,
      lateMinutes,
      inconsistent: punches.length > 0 && punches.length % 2 !== 0,
    };
  }, [dayForm, employeeSummaries, state.workShifts]);

  const handleSaveDay = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employeeSummaries.find((s) => s.badge === dayForm.badge);
    saveTimesheetRecord({
      id: dayForm.id,
      badge: dayForm.badge,
      timeclockId: emp?.operator?.timeclockId,
      employeeName: emp?.employeeName || dayForm.badge,
      date: dayForm.date,
      clockIn: dayPreview.clockIn,
      clockOut: dayPreview.clockOut,
      punches: dayForm.absence ? [] : dayPreview.punches.length > 0 ? dayPreview.punches : undefined,
      lunchMinutes: dayPreview.breakMinutes,
      workedHours: dayPreview.workedHours,
      overtimeHours: dayPreview.overtimeHours,
      lateMinutes: dayPreview.lateMinutes,
      absence: dayForm.absence,
      inconsistent: dayPreview.inconsistent,
      notes: dayForm.notes.trim() || undefined,
      source: 'manual',
    });
    setDayModalOpen(false);
  };

  const handleExportIndividualCSV = () => {
    if (!activeEmployeeSummary) return;
    exportToCSV(
      `ponto_${activeEmployeeSummary.badge}_${monthFilter}.csv`,
      [
        'Matrícula',
        'Colaborador',
        'Data',
        'Batidas',
        'Entrada',
        'Saída',
        'Almoço (min)',
        'Horas Trabalhadas',
        'Horas Extras',
        'Atraso (min)',
        'Falta',
        'Observações',
      ],
      individualRecords.map((r) => [
        r.badge,
        r.employeeName,
        formatDate(r.date),
        (r.punches || []).join(' | '),
        r.clockIn || '-',
        r.clockOut || '-',
        r.lunchMinutes ?? '-',
        r.workedHours.toFixed(2),
        r.overtimeHours.toFixed(2),
        r.lateMinutes || 0,
        r.absence ? 'Sim' : 'Não',
        r.notes || '',
      ])
    );
  };

  const handleLaunchPayrollToFinance = (summary: EmployeePayrollSummary) => {
    if (summary.totalToReceive <= 0) {
      addToast({ type: 'warning', title: 'Sem valor a lançar para este colaborador no mês' });
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    addFinancialEntry({
      type: 'Saída',
      description: `Folha de Pagamento ${monthFilter} — ${summary.employeeName}`,
      category: 'Salários',
      supplierOrClient: summary.employeeName,
      amount: Number(summary.totalToReceive.toFixed(2)),
      date: todayIso,
      dueDate: todayIso,
      paymentMethod: 'PIX / Transferência',
      status: 'Pendente',
      notes: `${formatHoursDecimal(summary.normalHours)} normais + ${formatHoursDecimal(
        summary.overtimeHours
      )} extras.`,
    });
  };

  // =========================================================================
  // CONTROLES CONCENTRADOS NO HEADER PRINCIPAL (VIA PORTAL — ZERO SUBHEADER!)
  // =========================================================================
  const headerControls = (
    <>
      {/* Seletor de Colaborador no Header quando em Ponto & Presença */}
      {submodule === 'ponto-individual' && employeeSummaries.length > 0 && (
        <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1">
          <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <select
            value={effectiveBadge}
            onChange={(e) => setSelectedBadge(e.target.value)}
            className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none max-w-[160px]"
          >
            {employeeSummaries.map((s) => (
              <option key={s.badge} value={s.badge}>
                {s.employeeName}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Botões de ação contextuais no Header (seletor de data já está unificado no Header global!) */}
      {submodule === 'visao-geral' && (
        <button
          type="button"
          onClick={() => setSubmodule('importacao')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Importar TXT</span>
        </button>
      )}

      {submodule === 'ponto-individual' && (
        <>
          <button
            type="button"
            onClick={() => openNewDayModal()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
          >
            <Plus className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Lançar Dia</span>
          </button>
          {effectiveBadge && (
            <button
              type="button"
              onClick={() => setPrintTargetBadge(effectiveBadge)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir Folha A4
            </button>
          )}
        </>
      )}
    </>
  );

  return (
    <div className="space-y-3">
      {/* Injeta controles direto no Header principal */}
      {headerPortalEl && createPortal(headerControls, headerPortalEl)}

      {/* SUBMÓDULO 1: VISÃO GERAL (100% DA TELA SEM SCROLL) */}
      {submodule === 'visao-geral' && (
        <HRDashboardOverview
          monthFilter={monthFilter}
          operators={state.operators}
          workShifts={state.workShifts}
          monthRecords={monthRecords}
          employeeSummaries={employeeSummaries}
          kpis={kpis}
          onNavigateTab={setSubmodule}
          onOpenEmployeeTimesheet={openEmployeeTimesheet}
        />
      )}

      {/* SUBMÓDULO 2: PONTO & PRESENÇA (EXATO PADRÃO DA REFERÊNCIA) */}
      {submodule === 'ponto-individual' && activeEmployeeSummary && (
        <HRIndividualView
          monthFilter={monthFilter}
          onChangeMonth={setMonthFilter}
          employeeSummary={activeEmployeeSummary}
          records={individualRecords}
          onEditRecord={openEditDayModal}
          onCreateForDate={(isoDate) => openNewDayModal(isoDate)}
          onDeleteRecord={deleteTimesheetRecord}
          onExportCSV={handleExportIndividualCSV}
        />
      )}

      {/* SUBMÓDULO 3: COLABORADORES */}
      {submodule === 'colaboradores' && (
        <HRCollaboratorsTab onOpenTimesheet={openEmployeeTimesheet} />
      )}

      {/* SUBMÓDULO 4: TURNOS & ESCALAS */}
      {submodule === 'turnos' && <HRShiftsTab />}

      {/* SUBMÓDULO 5: FOLHA & PAGAMENTOS */}
      {submodule === 'pagamentos' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Colaborador</th>
                <th className="px-3 py-2.5">Turno</th>
                <th className="px-3 py-2.5 text-right">H. Normais</th>
                <th className="px-3 py-2.5 text-right">H. Extras</th>
                <th className="px-3 py-2.5 text-right">Valor/h</th>
                <th className="px-3 py-2.5 text-right">Base</th>
                <th className="px-3 py-2.5 text-right">Extras (R$)</th>
                <th className="px-3 py-2.5 text-right">Total Líquido</th>
                <th className="px-3 py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employeeSummaries.map((s) => (
                <tr key={s.badge} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <p className="font-bold text-slate-900">{s.employeeName}</p>
                    <p className="text-[10px] text-slate-500">{s.badge}</p>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {s.shift ? s.shift.name : 'Padrão'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {formatHoursDecimal(s.normalHours)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-amber-700">
                    {formatHoursDecimal(s.overtimeHours)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-600">
                    {formatCurrency(s.salaryRate)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {formatCurrency(s.normalPay)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-indigo-700">
                    {formatCurrency(s.overtimePay)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-extrabold text-emerald-700">
                    {formatCurrency(s.totalToReceive)}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPrintTargetBadge(s.badge)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        title="Imprimir Folha A4"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLaunchPayrollToFinance(s)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                        title="Criar despesa de salário no módulo Financeiro"
                      >
                        <Send className="w-3 h-3" />
                        Lançar Fin.
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-slate-200 font-bold">
              <tr>
                <td colSpan={7} className="px-3 py-2.5 text-right text-slate-700">
                  TOTAL DA FOLHA ({formatMonthLabel(monthFilter)}):
                </td>
                <td className="px-3 py-2.5 text-right text-emerald-800 text-sm">
                  {formatCurrency(kpis.totalPayroll)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* SUBMÓDULO 6: IMPORTAR PONTO (TXT / EXCEL) */}
      {submodule === 'importacao' && (
        <HRImportTab
          onImported={(latestMonth) => {
            if (latestMonth) setMonthFilter(latestMonth);
            setSubmodule('visao-geral');
          }}
        />
      )}

      {/* Modal de Lançar / Ajustar Dia */}
      <Modal
        open={dayModalOpen}
        onClose={() => setDayModalOpen(false)}
        title={dayForm.id ? 'Ajustar Registro de Ponto' : 'Lançar Dia no Ponto'}
        size="md"
      >
        <form onSubmit={handleSaveDay} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Colaborador</label>
              <select
                value={dayForm.badge}
                onChange={(e) => setDayForm({ ...dayForm, badge: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
              >
                {employeeSummaries.map((e) => (
                  <option key={e.badge} value={e.badge}>
                    {e.employeeName} ({e.badge})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Data</label>
              <input
                type="date"
                required
                value={dayForm.date}
                onChange={(e) => setDayForm({ ...dayForm, date: e.target.value })}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-700 cursor-pointer">
            <input
              type="checkbox"
              checked={dayForm.absence}
              onChange={(e) => setDayForm({ ...dayForm, absence: e.target.checked })}
              className="rounded border-slate-300 text-red-600"
            />
            Marcar como Falta
          </label>

          {!dayForm.absence && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Entradas e Saídas do Dia
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setDayForm({
                      ...dayForm,
                      pairs: [...dayForm.pairs, { entry: '', exit: '' }],
                    })
                  }
                  className="text-xs font-bold text-blue-600 hover:text-blue-700"
                >
                  + Adicionar período
                </button>
              </div>

              <div className="space-y-2">
                {dayForm.pairs.map((pair, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Entrada {idx + 1}
                      </label>
                      <input
                        type="time"
                        value={pair.entry}
                        onChange={(e) => {
                          const next = [...dayForm.pairs];
                          next[idx] = { ...next[idx], entry: e.target.value };
                          setDayForm({ ...dayForm, pairs: next });
                        }}
                        className="w-full px-2 py-1.5 text-sm border border-slate-300 rounded-lg font-mono bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Saída {idx + 1}
                      </label>
                      <input
                        type="time"
                        value={pair.exit}
                        onChange={(e) => {
                          const next = [...dayForm.pairs];
                          next[idx] = { ...next[idx], exit: e.target.value };
                          setDayForm({ ...dayForm, pairs: next });
                        }}
                        className="w-full px-2 py-1.5 text-sm border border-slate-300 rounded-lg font-mono bg-white"
                      />
                    </div>
                    {dayForm.pairs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = dayForm.pairs.filter((_, i) => i !== idx);
                          setDayForm({ ...dayForm, pairs: next });
                        }}
                        className="px-2 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 rounded-lg"
                        title="Remover período"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Resumo automático calculado */}
              <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-900">Cálculo Automático da Jornada</span>
                  {dayPreview.isPJ && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold">
                      PJ · Sem atraso / Sem hora extra
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                  <div className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="block text-[10px] text-slate-500">Jornada</span>
                    <strong className="text-slate-900 font-mono">
                      {formatHoursDecimal(dayPreview.workedHours)}
                    </strong>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="block text-[10px] text-slate-500">Intervalos</span>
                    <strong className="text-slate-900 font-mono">
                      {dayPreview.breakMinutes} min
                    </strong>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="block text-[10px] text-slate-500">Horas Extras</span>
                    <strong className="text-slate-900 font-mono">
                      {dayPreview.isPJ ? '—' : formatHoursDecimal(dayPreview.overtimeHours)}
                    </strong>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="block text-[10px] text-slate-500">Atraso</span>
                    <strong className="text-slate-900 font-mono">
                      {dayPreview.isPJ ? '—' : `${dayPreview.lateMinutes} min`}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Justificativa / Observação
            </label>
            <input
              type="text"
              value={dayForm.notes}
              onChange={(e) => setDayForm({ ...dayForm, notes: e.target.value })}
              placeholder="Ex: Ajuste manual de batida esquecida"
              className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDayModalOpen(false)}
              className="px-4 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Salvar Registro
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal de Impressão A4 */}
      {printTargetBadge && (
        <TimesheetPrintModal
          open={Boolean(printTargetBadge)}
          onClose={() => setPrintTargetBadge(null)}
          employeeName={
            employeeSummaries.find((s) => s.badge === printTargetBadge)?.employeeName ||
            printTargetBadge
          }
          badge={printTargetBadge}
          month={monthFilter}
          operator={state.operators.find((o) => o.badge === printTargetBadge)}
          records={monthRecords.filter((r) => r.badge === printTargetBadge)}
        />
      )}
    </div>
  );
};
