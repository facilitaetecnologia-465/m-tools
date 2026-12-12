import React, { useMemo, useState } from 'react';
import { CalendarDays, Edit3, Plus, Clock, AlertTriangle } from 'lucide-react';
import { TimesheetRecord } from '../../types';
import { formatDate, formatHoursDecimal } from '../../utils/format';

interface HRMonthlyCalendarProps {
  month: string; // YYYY-MM
  employeeName: string;
  records: TimesheetRecord[];
  onEditRecord: (record: TimesheetRecord) => void;
  onCreateForDate: (isoDate: string) => void;
}

type DayStatus = 'present' | 'overtime' | 'late' | 'inconsistent' | 'absence' | 'weekend' | 'empty';

const STATUS_STYLES: Record<
  DayStatus,
  { cell: string; dot: string; label: string; badge: string }
> = {
  present: {
    cell: 'bg-emerald-100/90 text-emerald-900 border-emerald-300 hover:bg-emerald-200/80',
    dot: 'bg-emerald-500',
    label: 'Presente',
    badge: 'bg-emerald-100 text-emerald-800',
  },
  overtime: {
    cell: 'bg-indigo-100/90 text-indigo-900 border-indigo-300 hover:bg-indigo-200/80',
    dot: 'bg-indigo-500',
    label: 'Hora Extra',
    badge: 'bg-indigo-100 text-indigo-800',
  },
  late: {
    cell: 'bg-amber-100/95 text-amber-900 border-amber-300 hover:bg-amber-200/80',
    dot: 'bg-amber-500',
    label: 'Atraso',
    badge: 'bg-amber-100 text-amber-900',
  },
  inconsistent: {
    cell: 'bg-orange-100/95 text-orange-900 border-orange-300 hover:bg-orange-200/80',
    dot: 'bg-orange-500',
    label: 'Batida Ímpar',
    badge: 'bg-orange-100 text-orange-900',
  },
  absence: {
    cell: 'bg-red-100/95 text-red-900 border-red-300 hover:bg-red-200/80',
    dot: 'bg-red-500',
    label: 'Falta',
    badge: 'bg-red-100 text-red-800',
  },
  weekend: {
    cell: 'bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100',
    dot: 'bg-slate-300',
    label: 'Fim de Semana',
    badge: 'bg-slate-100 text-slate-600',
  },
  empty: {
    cell: 'bg-white text-slate-500 border-slate-200/70 hover:bg-slate-50',
    dot: 'bg-slate-200',
    label: 'Sem Registro',
    badge: 'bg-slate-100 text-slate-600',
  },
};

const WEEK_HEADERS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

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

function classifyDay(rec: TimesheetRecord | undefined, dow: number): DayStatus {
  if (!rec) {
    return dow === 0 || dow === 6 ? 'weekend' : 'empty';
  }
  if (rec.absence) return 'absence';
  if (rec.inconsistent) return 'inconsistent';
  if ((rec.lateMinutes || 0) > 0) return 'late';
  if (rec.overtimeHours > 0) return 'overtime';
  return 'present';
}

export const HRMonthlyCalendar: React.FC<HRMonthlyCalendarProps> = ({
  month,
  employeeName,
  records,
  onEditRecord,
  onCreateForDate,
}) => {
  const [selectedIso, setSelectedIso] = useState<string>('');

  const { year, monthIdx, cells, counts } = useMemo(() => {
    const [yStr, mStr] = month.split('-');
    const y = Number(yStr) || new Date().getFullYear();
    const m = (Number(mStr) || 1) - 1;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const firstDow = new Date(y, m, 1).getDay(); // 0=Dom .. 6=Sáb
    const leadingBlanks = (firstDow + 6) % 7; // começa na Segunda

    const recMap = new Map<string, TimesheetRecord>();
    records.forEach((r) => recMap.set(r.date, r));

    const builtCells: Array<{
      iso: string;
      day: number;
      dow: number;
      record?: TimesheetRecord;
      status: DayStatus;
    } | null> = [];

    for (let i = 0; i < leadingBlanks; i++) builtCells.push(null);

    const c = { present: 0, overtime: 0, late: 0, inconsistent: 0, absence: 0 };

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = new Date(y, m, d).getDay();
      const record = recMap.get(iso);
      const status = classifyDay(record, dow);
      if (status in c) c[status as keyof typeof c]++;
      builtCells.push({ iso, day: d, dow, record, status });
    }

    return { year: y, monthIdx: m, cells: builtCells, counts: c };
  }, [month, records]);

  const activeCell = useMemo(() => {
    if (selectedIso) {
      const found = cells.find((c) => c && c.iso === selectedIso);
      if (found) return found;
    }
    // Seleciona automaticamente o último dia com registro do mês
    const withRec = [...cells].reverse().find((c) => c && c.record);
    return withRec || cells.find((c) => c !== null) || null;
  }, [cells, selectedIso]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-slate-900 truncate">
              Calendário — {MONTH_PT[monthIdx]} {year}
            </h4>
            <p className="text-[10px] text-slate-500 truncate">{employeeName}</p>
          </div>
        </div>
        <span className="text-[10px] font-semibold text-slate-400 shrink-0">
          Clique no dia
        </span>
      </div>

      {/* Cabeçalho dias da semana */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK_HEADERS.map((h) => (
          <div key={h} className="text-[10px] font-bold text-slate-400 py-0.5">
            {h}
          </div>
        ))}

        {/* Células do mês */}
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`blank-${idx}`} className="aspect-square" />;
          const st = STATUS_STYLES[cell.status];
          const isSelected = activeCell?.iso === cell.iso;
          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => setSelectedIso(cell.iso)}
              title={`${formatDate(cell.iso)} — ${st.label}${
                cell.record && !cell.record.absence
                  ? ` (${formatHoursDecimal(cell.record.workedHours)})`
                  : ''
              }`}
              className={`aspect-square rounded-lg border text-[11px] font-bold flex flex-col items-center justify-center relative transition ${
                st.cell
              } ${isSelected ? 'ring-2 ring-blue-600 ring-offset-1 scale-[1.04] z-10' : ''}`}
            >
              <span>{cell.day}</span>
              {cell.record && (
                <span className={`w-1.5 h-1.5 rounded-full mt-0.5 ${st.dot}`} />
              )}
            </button>
          );
        })}
      </div>

      {/* Legenda de Cores */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-slate-100 text-[10px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
          Presente ({counts.present})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-indigo-400" />
          Extra ({counts.overtime})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
          Atraso ({counts.late})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-orange-400" />
          Ímpar ({counts.inconsistent})
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-400" />
          Falta ({counts.absence})
        </span>
      </div>

      {/* Painel rápido do dia clicado */}
      {activeCell && (
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-slate-900">
                {formatDate(activeCell.iso)}
              </span>
              <span
                className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  STATUS_STYLES[activeCell.status].badge
                }`}
              >
                {STATUS_STYLES[activeCell.status].label}
              </span>
            </div>

            {activeCell.record ? (
              <button
                type="button"
                onClick={() => onEditRecord(activeCell.record!)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-400 text-blue-600 text-[11px] font-semibold transition"
              >
                <Edit3 className="w-3 h-3" /> Ajustar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onCreateForDate(activeCell.iso)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition"
              >
                <Plus className="w-3 h-3" /> Lançar
              </button>
            )}
          </div>

          {activeCell.record ? (
            activeCell.record.absence ? (
              <p className="text-[11px] text-red-700 font-medium">
                Falta registrada{activeCell.record.notes ? ` — ${activeCell.record.notes}` : ''}.
              </p>
            ) : (
              <div className="space-y-1.5">
                {activeCell.record.punches && activeCell.record.punches.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {activeCell.record.punches.map((p, i) => (
                      <span
                        key={i}
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border ${
                          i % 2 === 0
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] font-mono text-slate-700">
                    {activeCell.record.clockIn || '--:--'} → {activeCell.record.clockOut || '--:--'}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                    <Clock className="w-3 h-3 text-blue-500" />
                    {formatHoursDecimal(activeCell.record.workedHours)}
                  </span>
                  {activeCell.record.overtimeHours > 0 && (
                    <span className="font-bold text-indigo-700">
                      +{formatHoursDecimal(activeCell.record.overtimeHours)} extra
                    </span>
                  )}
                  {(activeCell.record.lateMinutes || 0) > 0 && (
                    <span className="font-bold text-amber-700">
                      {activeCell.record.lateMinutes} min atraso
                    </span>
                  )}
                  {activeCell.record.inconsistent && (
                    <span className="inline-flex items-center gap-0.5 font-bold text-orange-700">
                      <AlertTriangle className="w-3 h-3" /> Batida ímpar
                    </span>
                  )}
                </div>
              </div>
            )
          ) : (
            <p className="text-[11px] text-slate-500">
              Sem batidas registradas nesta data. Clique em <strong>Lançar</strong> para registrar ponto ou falta.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
