import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Trash2,
  Plus,
  Table2,
  Download,
} from 'lucide-react';
import { TimesheetRecord } from '../../types';
import { EmployeePayrollSummary } from './HRDashboardOverview';
import { formatCurrency, formatDate, formatHoursDecimal } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface HRIndividualViewProps {
  monthFilter: string;
  onChangeMonth: (nextMonth: string) => void;
  employeeSummary: EmployeePayrollSummary;
  records: TimesheetRecord[];
  onEditRecord: (record: TimesheetRecord) => void;
  onCreateForDate: (isoDate: string) => void;
  onDeleteRecord: (id: string) => void;
  onExportCSV: () => void;
}

type DayStatus = 'present' | 'overtime' | 'late' | 'inconsistent' | 'absence' | 'empty';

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

const WEEKDAY_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const WEEK_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function shiftMonth(yyyyMm: string, delta: number): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function classifyRecord(rec?: TimesheetRecord): DayStatus {
  if (!rec) return 'empty';
  if (rec.absence) return 'absence';
  if (rec.inconsistent) return 'inconsistent';
  if ((rec.lateMinutes || 0) > 0) return 'late';
  if (rec.overtimeHours > 0) return 'overtime';
  return 'present';
}

const CIRCLE_STYLES: Record<DayStatus, string> = {
  present: 'bg-emerald-500 text-white font-bold shadow-xs',
  overtime: 'bg-indigo-500 text-white font-bold shadow-xs',
  late: 'bg-amber-400 text-slate-950 font-bold shadow-xs',
  inconsistent: 'bg-orange-500 text-white font-bold shadow-xs',
  absence: 'bg-red-500 text-white font-bold shadow-xs',
  empty: 'text-slate-600 hover:bg-slate-100 font-medium',
};

const STATUS_PILL: Record<DayStatus, { label: string; cls: string }> = {
  present: { label: '• Presença', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  overtime: { label: '• Hora Extra', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  late: { label: '• Atraso', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  inconsistent: { label: '• Batida Ímpar', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
  absence: { label: '• Falta', cls: 'bg-red-50 text-red-700 border-red-200' },
  empty: { label: '• Sem Registro', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const HRIndividualView: React.FC<HRIndividualViewProps> = ({
  monthFilter,
  onChangeMonth,
  employeeSummary,
  records,
  onEditRecord,
  onCreateForDate,
  onDeleteRecord,
  onExportCSV,
}) => {
  const [selectedIso, setSelectedIso] = useState<string>('');
  const [tableModalOpen, setTableModalOpen] = useState(false);

  const { year, monthIdx, cells, workingDaysInMonth } = useMemo(() => {
    const [yStr, mStr] = monthFilter.split('-');
    const y = Number(yStr) || new Date().getFullYear();
    const m = (Number(mStr) || 1) - 1;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const firstDow = new Date(y, m, 1).getDay(); // 0=Dom..6=Sáb

    const recMap = new Map<string, TimesheetRecord>();
    records.forEach((r) => recMap.set(r.date, r));

    const list: Array<{
      iso: string;
      day: number;
      dow: number;
      record?: TimesheetRecord;
      status: DayStatus;
    } | null> = [];

    for (let i = 0; i < firstDow; i++) list.push(null);

    let wd = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = new Date(y, m, d).getDay();
      if (dow !== 0 && dow !== 6) wd++;
      const record = recMap.get(iso);
      list.push({
        iso,
        day: d,
        dow,
        record,
        status: classifyRecord(record),
      });
    }

    return { year: y, monthIdx: m, cells: list, workingDaysInMonth: wd };
  }, [monthFilter, records]);

  const activeCell = useMemo(() => {
    if (selectedIso) {
      const found = cells.find((c) => c && c.iso === selectedIso);
      if (found) return found;
    }
    const lastWithRecord = [...cells].reverse().find((c) => c && c.record);
    return lastWithRecord || cells.find((c) => c !== null) || null;
  }, [cells, selectedIso]);

  const totalDays = employeeSummary.daysWorked + employeeSummary.absences;
  const attendancePct =
    totalDays > 0 ? ((totalDays - employeeSummary.absences) / totalDays) * 100 : 100;
  const donutDash = 226.2;
  const donutOffset = donutDash - (donutDash * Math.min(100, attendancePct)) / 100;

  const activePunches = activeCell?.record?.punches || [];
  const pEntrada = activePunches[0] || activeCell?.record?.clockIn || '--:--';
  const pSaidaInt = activePunches.length >= 4 ? activePunches[1] : '--:--';
  const pRetorno = activePunches.length >= 4 ? activePunches[2] : '--:--';
  const pSaida =
    activePunches.length >= 2
      ? activePunches[activePunches.length - 1]
      : activeCell?.record?.clockOut || '--:--';

  const overtimeDaysCount = useMemo(
    () => records.filter((r) => !r.absence && r.overtimeHours > 0).length,
    [records]
  );

  return (
    <div className="space-y-3">
      {/* ================================================================= */}
      {/* LINHA 1: CABEÇALHO DO COLABORADOR (IGUAL À REFERÊNCIA)            */}
      {/* ================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {employeeSummary.operator?.imageUrl ? (
            <img
              src={employeeSummary.operator.imageUrl}
              alt={employeeSummary.employeeName}
              className="w-11 h-11 rounded-full object-cover border-2 border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
              {employeeSummary.employeeName
                .split(' ')
                .slice(0, 2)
                .map((n) => n[0])
                .join('')
                .toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900 truncate">
                {employeeSummary.employeeName}
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {employeeSummary.operator?.status || 'Ativo'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mt-0.5">
              <span>
                Matrícula: <strong className="text-slate-800">{employeeSummary.badge}</strong>
              </span>
              <span>•</span>
              <span>{employeeSummary.operator?.sector || 'Produção'}</span>
              <span>•</span>
              <span>
                Turno:{' '}
                <strong className="text-slate-800">
                  {employeeSummary.shift?.name || 'Padrão'}
                </strong>
              </span>
              {employeeSummary.operator?.admissionDate && (
                <>
                  <span>•</span>
                  <span>
                    Admissão:{' '}
                    <strong className="text-slate-800">
                      {formatDate(employeeSummary.operator.admissionDate)}
                    </strong>
                  </span>
                </>
              )}
              {employeeSummary.operator?.timeclockId && (
                <span className="px-2 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold">
                  RELÓGIO ID #{employeeSummary.operator.timeclockId}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTableModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
          >
            <Table2 className="w-3.5 h-3.5 text-blue-600" />
            Tabela Completa ({records.length})
          </button>
          <button
            type="button"
            onClick={onExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            CSV
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 2: 6 KPI CARDS COM BORDA LATERAL COLORIDA                   */}
      {/* ================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <div className="bg-white rounded-xl border border-slate-200/80 border-l-4 border-l-emerald-500 p-3 shadow-xs">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
            Presenças
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 leading-none">
            {employeeSummary.daysWorked}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {attendancePct.toFixed(1)}% assiduidade no mês
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 border-l-4 border-l-red-500 p-3 shadow-xs">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-red-600">
            Faltas
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 leading-none">
            {employeeSummary.absences}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {employeeSummary.absences === 0 ? 'Sem faltas registradas' : 'Faltas apuradas'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 border-l-4 border-l-amber-400 p-3 shadow-xs">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
            Atrasos
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 leading-none">
            {employeeSummary.lateCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {employeeSummary.lateMinutesTotal} min acumulados
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 border-l-4 border-l-violet-500 p-3 shadow-xs">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-violet-700">
            Batidas Ímpares
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 leading-none">
            {employeeSummary.inconsistentCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {employeeSummary.inconsistentCount === 0
              ? 'Nenhuma pendência'
              : 'Revisar marcação'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 border-l-4 border-l-orange-400 p-3 shadow-xs">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600">
            Horas Extras
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1 leading-none">
            {formatHoursDecimal(employeeSummary.overtimeHours)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {overtimeDaysCount} dia(s) · {formatCurrency(employeeSummary.overtimePay)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 border-l-4 border-l-blue-600 p-3 shadow-xs">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
            Total Horas / Valor
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1 leading-none">
            {formatHoursDecimal(employeeSummary.totalHours)}
          </div>
          <div className="text-[10px] font-bold text-emerald-700 mt-1">
            {formatCurrency(employeeSummary.totalToReceive)}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* LINHA 3: 3 COLUNAS (CALENDÁRIO | DETALHES DO DIA | SITUAÇÃO)      */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* COLUNA 1: CALENDÁRIO MENSAL COM BOLINHAS COLORIDAS */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-extrabold text-slate-900">Calendário Mensal</h3>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <button
                  type="button"
                  onClick={() => onChangeMonth(shiftMonth(monthFilter, -1))}
                  className="p-1 rounded-md hover:bg-slate-100 text-slate-500"
                  title="Mês anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[105px] text-center">
                  {MONTH_PT[monthIdx]} {year}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeMonth(shiftMonth(monthFilter, 1))}
                  className="p-1 rounded-md hover:bg-slate-100 text-slate-500"
                  title="Próximo mês"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-y-1.5 text-center">
              {WEEK_HEADERS.map((w) => (
                <div key={w} className="text-[10px] font-bold text-slate-400 pb-1">
                  {w}
                </div>
              ))}

              {cells.map((cell, idx) => {
                if (!cell) return <div key={`b-${idx}`} className="h-8" />;
                const isSelected = activeCell?.iso === cell.iso;
                return (
                  <div key={cell.iso} className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setSelectedIso(cell.iso)}
                      className={`w-8 h-8 rounded-full text-xs flex items-center justify-center transition ${
                        CIRCLE_STYLES[cell.status]
                      } ${
                        isSelected
                          ? 'ring-2 ring-blue-600 ring-offset-2 scale-105'
                          : ''
                      }`}
                    >
                      {cell.day}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Legenda compacta no rodapé */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 mt-3 border-t border-slate-100 text-[10px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Presença
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-indigo-500" /> Extra
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" /> Atraso
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-orange-500" /> Ímpar
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500" /> Falta
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-300" /> Sem registro
            </span>
          </div>
        </div>

        {/* COLUNA 2: DETALHES DO DIA SELECIONADO */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between space-y-2.5">
          {activeCell ? (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-900">Detalhes do Dia</h3>
                    <p className="text-[11px] font-semibold text-slate-500">
                      {formatDate(activeCell.iso)} • {WEEKDAY_PT[activeCell.dow]}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                      STATUS_PILL[activeCell.status].cls
                    }`}
                  >
                    {STATUS_PILL[activeCell.status].label}
                  </span>
                </div>

                {/* Grade 4 colunas de batidas (ENTRADA | SAÍDA INT. | RETORNO | SAÍDA) */}
                <div className="grid grid-cols-4 gap-1.5 text-center bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 block">ENTRADA</span>
                    <span className="text-xs font-extrabold font-mono text-slate-900">
                      {activeCell.record?.absence ? '--:--' : pEntrada}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 block">SAÍDA INT.</span>
                    <span className="text-xs font-extrabold font-mono text-slate-900">
                      {activeCell.record?.absence ? '--:--' : pSaidaInt}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 block">RETORNO</span>
                    <span className="text-xs font-extrabold font-mono text-slate-900">
                      {activeCell.record?.absence ? '--:--' : pRetorno}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 block">SAÍDA</span>
                    <span className="text-xs font-extrabold font-mono text-slate-900">
                      {activeCell.record?.absence ? '--:--' : pSaida}
                    </span>
                  </div>
                </div>

                {/* Total Trabalhado */}
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    Total Trabalhado:
                  </span>
                  <span className="font-extrabold text-slate-900">
                    {activeCell.record && !activeCell.record.absence
                      ? formatHoursDecimal(activeCell.record.workedHours)
                      : '00h00'}
                  </span>
                </div>

                {/* Ocorrências do Dia */}
                {activeCell.record ? (
                  activeCell.record.absence ? (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" /> Falta Registrada
                      </div>
                      <p className="text-[11px] text-red-700 mt-0.5">
                        Dia sem comparecimento registrado no espelho.
                      </p>
                    </div>
                  ) : activeCell.record.inconsistent || (activeCell.record.lateMinutes || 0) > 0 ? (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        Ocorrência Detectada
                      </div>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        {activeCell.record.inconsistent
                          ? `Número ímpar de batidas (${activePunches.join(' • ')}). `
                          : ''}
                        {(activeCell.record.lateMinutes || 0) > 0
                          ? `Atraso de ${activeCell.record.lateMinutes} min na entrada.`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Sem Ocorrências Registradas
                      </div>
                      <p className="text-[11px] text-emerald-800/90 mt-0.5">
                        Dia de trabalho regular
                        {activeCell.record.overtimeHours > 0
                          ? ` com +${formatHoursDecimal(activeCell.record.overtimeHours)} extra.`
                          : ' sem registros de atraso ou falta.'}
                      </p>
                    </div>
                  )
                ) : (
                  <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 px-3 py-2.5 text-xs text-slate-500">
                    Nenhuma batida importada para esta data.
                  </div>
                )}
              </div>

              {/* Justificativa + Ações */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[9.5px] font-extrabold uppercase text-slate-400">
                    Justificativa / Obs.
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {activeCell.record?.notes || 'Sem justificativas anexadas para esta data.'}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {activeCell.record ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditRecord(activeCell.record!)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:border-blue-400 text-blue-600 transition"
                        title="Editar / ajustar dia"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(activeCell.record!.id)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:border-red-400 text-red-600 transition"
                        title="Excluir registro"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onCreateForDate(activeCell.iso)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition"
                    >
                      <Plus className="w-3 h-3" /> Lançar
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* COLUNA 3: SITUAÇÃO DO PERÍODO (DONUT AZUL + RESUMO) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-extrabold text-slate-900 mb-3">Situação do Período</h3>

            <div className="flex items-center gap-4">
              {/* Donut Circular Azul */}
              <div className="relative w-24 h-24 shrink-0">
                <svg viewBox="0 0 90 90" className="w-full h-full -rotate-90">
                  <circle cx="45" cy="45" r="36" fill="none" stroke="#e2e8f0" strokeWidth="8" />
                  <circle
                    cx="45"
                    cy="45"
                    r="36"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={donutDash}
                    strokeDashoffset={donutOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1">
                  <span className="text-sm font-extrabold text-slate-900 leading-none">
                    {attendancePct.toFixed(1)}%
                  </span>
                  <span className="text-[8.5px] text-slate-500 mt-0.5 leading-tight">
                    Assiduidade
                  </span>
                </div>
              </div>

              {/* Lista de Métricas */}
              <div className="flex-1 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-blue-600" /> Taxa Assiduidade
                  </span>
                  <span className="font-bold text-slate-900">{attendancePct.toFixed(1)}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" /> Presenças
                  </span>
                  <span className="font-bold text-slate-900">{employeeSummary.daysWorked}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-red-500" /> Faltas Apuradas
                  </span>
                  <span className="font-bold text-slate-900">{employeeSummary.absences}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" /> Horas Extras
                  </span>
                  <span className="font-bold text-slate-900">
                    {formatHoursDecimal(employeeSummary.overtimeHours)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-orange-500" /> Batidas Ímpares
                  </span>
                  <span className="font-bold text-slate-900">
                    {employeeSummary.inconsistentCount}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-amber-400" /> Atrasos
                  </span>
                  <span className="font-bold text-slate-900">{employeeSummary.lateCount}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-[11px]">
            <span className="text-slate-500">
              Mês de Referência:{' '}
              <strong className="text-slate-800">
                {MONTH_PT[monthIdx]} {year}
              </strong>
            </span>
            <span className="font-bold text-blue-600">{workingDaysInMonth} dias úteis</span>
          </div>
        </div>
      </div>

      {/* Modal com a Tabela Completa do Mês (quando o RH quiser ver todas as linhas juntas) */}
      <Modal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        title={`Espelho Completo — ${employeeSummary.employeeName} (${MONTH_PT[monthIdx]} ${year})`}
        size="xl"
      >
        <div className="overflow-x-auto max-h-[65vh]">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-3 py-2">Data</th>
                <th className="px-3 py-2">Batidas</th>
                <th className="px-3 py-2 text-right">Horas</th>
                <th className="px-3 py-2 text-right">Extras</th>
                <th className="px-3 py-2 text-right">Atraso</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => {
                const st = classifyRecord(r);
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono font-semibold">{formatDate(r.date)}</td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      {r.absence ? 'Falta' : (r.punches || [r.clockIn, r.clockOut]).join(' • ')}
                    </td>
                    <td className="px-3 py-2 text-right font-bold">
                      {r.absence ? '—' : formatHoursDecimal(r.workedHours)}
                    </td>
                    <td className="px-3 py-2 text-right text-indigo-700 font-semibold">
                      {r.overtimeHours > 0 ? `+${formatHoursDecimal(r.overtimeHours)}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-amber-700 font-semibold">
                      {(r.lateMinutes || 0) > 0 ? `${r.lateMinutes}m` : '—'}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${STATUS_PILL[st].cls}`}>
                        {STATUS_PILL[st].label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setTableModalOpen(false);
                          onEditRecord(r);
                        }}
                        className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(r.id)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
};
