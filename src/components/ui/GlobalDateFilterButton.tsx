import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const MONTH_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function formatMonthShort(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_SHORT[(m || 1) - 1] || 'Mês'}/${y}`;
}

function formatBrShort(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y?.slice(-2)}`;
}

export const GlobalDateFilterButton: React.FC = () => {
  const { dateFilter, setDateFilter, availablePeriods } = useApp();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'month' | 'year' | 'range'>(() =>
    dateFilter.mode === 'year'
      ? 'year'
      : dateFilter.mode === 'range'
      ? 'range'
      : 'month'
  );
  const [selectedYearInPicker, setSelectedYearInPicker] = useState<string>(
    () => dateFilter.year || dateFilter.month?.slice(0, 4) || availablePeriods.years[0] || String(new Date().getFullYear())
  );
  const [rangeStart, setRangeStart] = useState<string>(dateFilter.startDate || '');
  const [rangeEnd, setRangeEnd] = useState<string>(dateFilter.endDate || '');

  const effectivePickerYear = useMemo(() => {
    if (availablePeriods.years.includes(selectedYearInPicker)) return selectedYearInPicker;
    return availablePeriods.years[0] || String(new Date().getFullYear());
  }, [availablePeriods.years, selectedYearInPicker]);

  const monthsForYear = availablePeriods.monthsByYear[effectivePickerYear] || [];

  const buttonLabel = useMemo(() => {
    if (dateFilter.mode === 'all') return 'Todos os períodos';
    if (dateFilter.mode === 'year' && dateFilter.year) return `Ano ${dateFilter.year}`;
    if (dateFilter.mode === 'month' && dateFilter.month) return formatMonthShort(dateFilter.month);
    if (dateFilter.mode === 'range') {
      return `${formatBrShort(dateFilter.startDate)} → ${formatBrShort(dateFilter.endDate)}`;
    }
    return 'Período';
  }, [dateFilter]);

  const stepMonth = (direction: -1 | 1) => {
    const list = availablePeriods.allMonths; // ordenado desc (mais recente primeiro)
    if (list.length === 0) return;
    if (dateFilter.mode !== 'month' || !dateFilter.month) {
      setDateFilter({ mode: 'month', month: list[0] });
      return;
    }
    const idx = list.indexOf(dateFilter.month);
    // direction -1 = mês mais antigo (idx + 1); direction +1 = mês mais recente (idx - 1)
    const nextIdx = direction === -1 ? idx + 1 : idx - 1;
    if (nextIdx >= 0 && nextIdx < list.length) {
      setDateFilter({ mode: 'month', month: list[nextIdx] });
    }
  };

  const isFiltered = dateFilter.mode !== 'all';

  return (
    <div className="relative">
      <div
        className={`inline-flex items-center rounded-xl border transition shadow-2xs ${
          isFiltered
            ? 'bg-blue-50 border-blue-300 text-blue-800'
            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
        }`}
      >
        {dateFilter.mode === 'month' && availablePeriods.allMonths.length > 1 && (
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            className="p-1.5 text-slate-500 hover:text-blue-700 transition"
            title="Mês anterior com dados"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold"
          title="Filtrar por mês, ano ou período"
        >
          <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="whitespace-nowrap">{buttonLabel}</span>
          <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
        </button>

        {dateFilter.mode === 'month' && availablePeriods.allMonths.length > 1 && (
          <button
            type="button"
            onClick={() => stepMonth(1)}
            className="p-1.5 text-slate-500 hover:text-blue-700 transition"
            title="Próximo mês com dados"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}

        {isFiltered && (
          <button
            type="button"
            onClick={() => setDateFilter({ mode: 'all' })}
            className="pr-2 pl-0.5 py-1.5 text-blue-500 hover:text-red-600 transition"
            title="Limpar filtro de data (ver todos os períodos)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 max-w-[92vw] bg-white rounded-2xl shadow-xl border border-slate-200 z-50 p-3 space-y-3">
            {/* Abas de modo */}
            <div className="flex items-center justify-between gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
              {(
                [
                  ['month', 'Por Mês'],
                  ['year', 'Por Ano'],
                  ['range', 'Período'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex-1 py-1 rounded-lg transition ${
                    tab === id
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* MODO MÊS (apenas anos e meses com dados!) */}
            {tab === 'month' && (
              <div className="space-y-2.5">
                {availablePeriods.years.length > 0 ? (
                  <>
                    <div className="flex flex-wrap gap-1">
                      {availablePeriods.years.map((y) => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => setSelectedYearInPicker(y)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                            effectivePickerYear === y
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {y}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {[...monthsForYear].reverse().map((ym) => {
                        const mIdx = Number(ym.slice(5, 7)) - 1;
                        const active = dateFilter.mode === 'month' && dateFilter.month === ym;
                        return (
                          <button
                            key={ym}
                            type="button"
                            onClick={() => {
                              setDateFilter({ mode: 'month', month: ym });
                              setOpen(false);
                            }}
                            className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition ${
                              active
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50'
                            }`}
                          >
                            {MONTH_SHORT[mIdx]} / {ym.slice(2, 4)}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-2">
                    Nenhum mês com registros ainda.
                  </p>
                )}
              </div>
            )}

            {/* MODO ANO (apenas anos com dados!) */}
            {tab === 'year' && (
              <div className="grid grid-cols-2 gap-2">
                {availablePeriods.years.map((y) => {
                  const active = dateFilter.mode === 'year' && dateFilter.year === y;
                  const countM = (availablePeriods.monthsByYear[y] || []).length;
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => {
                        setDateFilter({ mode: 'year', year: y });
                        setOpen(false);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      <div className="text-sm font-extrabold">{y}</div>
                      <div
                        className={`text-[10px] ${
                          active ? 'text-blue-100' : 'text-slate-500'
                        }`}
                      >
                        {countM} mês(es) com dados
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* MODO PERÍODO PERSONALIZADO */}
            {tab === 'range' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">De</label>
                    <input
                      type="date"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Até</label>
                    <input
                      type="date"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!rangeStart && !rangeEnd}
                  onClick={() => {
                    setDateFilter({
                      mode: 'range',
                      startDate: rangeStart || undefined,
                      endDate: rangeEnd || undefined,
                    });
                    setOpen(false);
                  }}
                  className="w-full py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition"
                >
                  Aplicar Período
                </button>
              </div>
            )}

            {/* Rodapé: Mostrar Todos */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[10px] text-slate-400">
                Apenas períodos com dados reais
              </span>
              <button
                type="button"
                onClick={() => {
                  setDateFilter({ mode: 'all' });
                  setOpen(false);
                }}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Ver Todos
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
