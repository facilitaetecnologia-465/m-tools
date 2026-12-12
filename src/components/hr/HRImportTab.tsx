import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import {
  FileText,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Download,
  Calendar,
  Fingerprint,
  Trash2,
  Sparkles,
  RefreshCw,
  SkipForward,
  Ban,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Operator, TimesheetRecord } from '../../types';
import {
  ParsedTimeclockResult,
  parseTimeclockTextFile,
} from '../../utils/timeclockParser';
import { formatDate, formatHoursDecimal } from '../../utils/format';

interface ColumnMapping {
  badge: string;
  employeeName: string;
  date: string;
  clockIn: string;
  clockOut: string;
  workedHours: string;
  overtimeHours: string;
  lateMinutes: string;
  absence: string;
}

function parseNumberOrZero(val: unknown): number {
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(',', '.').replace(/[^0-9.-]/g, '');
    const n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  }
  return 0;
}

function normalizeDateCell(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const brMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return str;
}

function isSameTimesheet(existing: TimesheetRecord, incoming: Omit<TimesheetRecord, 'id'>): boolean {
  const exPunches = (existing.punches || []).join(',');
  const inPunches = (incoming.punches || []).join(',');
  if (exPunches && inPunches) return exPunches === inPunches;
  return (
    existing.clockIn === incoming.clockIn &&
    existing.clockOut === incoming.clockOut &&
    Math.abs(existing.workedHours - incoming.workedHours) < 0.01
  );
}

export const HRImportTab: React.FC<{
  onImported: (latestMonth?: string) => void;
}> = ({ onImported }) => {
  const {
    state,
    importTimeclockBatch,
    toggleIgnoredTimeclockId,
    importTimesheetRecords,
    clearTimesheetRecords,
    clearHrData,
    addToast,
  } = useApp();

  const [mode, setMode] = useState<'txt' | 'excel'>('txt');
  const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderEl(document.getElementById('admin-header-actions'));
  }, []);

  // Estado TXT (AGL_001.TXT)
  const [txtParsed, setTxtParsed] = useState<ParsedTimeclockResult | null>(null);
  const [txtParsing, setTxtParsing] = useState(false);
  const [autoCreateOps, setAutoCreateOps] = useState(true);
  const [updateModifiedDays, setUpdateModifiedDays] = useState(true);

  // Estado Excel
  const [excelFileName, setExcelFileName] = useState('');
  const [excelHeaders, setExcelHeaders] = useState<string[]>([]);
  const [excelRows, setExcelRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    badge: '',
    employeeName: '',
    date: '',
    clockIn: '',
    clockOut: '',
    workedHours: '',
    overtimeHours: '',
    lateMinutes: '',
    absence: '',
  });

  const ignoredSet = useMemo(
    () => new Set((state.ignoredTimeclockIds || []).map((id) => id.trim())),
    [state.ignoredTimeclockIds]
  );

  // Calcula em tempo real o diff incremental (Novos / Atualizados / Idênticos Ignorados / Ignorados por ID)
  const diffPreview = useMemo(() => {
    if (!txtParsed) return null;

    const existingMap = new Map<string, TimesheetRecord>();
    for (const r of state.timesheetRecords) {
      existingMap.set(`${r.badge}|${r.date}`, r);
    }

    const activeRecords: Omit<TimesheetRecord, 'id'>[] = [];
    let newCount = 0;
    let updatedCount = 0;
    let identicalCount = 0;
    let ignoredByEmployeeCount = 0;

    for (const rec of txtParsed.records) {
      if (rec.timeclockId && ignoredSet.has(rec.timeclockId.trim())) {
        ignoredByEmployeeCount++;
        continue;
      }

      activeRecords.push(rec);
      const existing = existingMap.get(`${rec.badge}|${rec.date}`);
      if (!existing) {
        newCount++;
      } else if (isSameTimesheet(existing, rec)) {
        identicalCount++;
      } else if (updateModifiedDays) {
        updatedCount++;
      } else {
        identicalCount++;
      }
    }

    return {
      activeRecords,
      newCount,
      updatedCount,
      identicalCount,
      ignoredByEmployeeCount,
    };
  }, [txtParsed, state.timesheetRecords, ignoredSet, updateModifiedDays]);

  const handleTxtFile = async (file: File) => {
    setTxtParsing(true);
    try {
      const text = await file.text();
      const result = parseTimeclockTextFile(
        text,
        file.name,
        state.operators,
        state.workShifts
      );
      if (result.validPunchCount === 0) {
        addToast({
          type: 'error',
          title: 'Nenhuma batida reconhecida no arquivo',
          description:
            'Verifique se o arquivo segue o padrão do relógio (colunas EnNo, Name, DateTime).',
        });
        setTxtParsed(null);
      } else {
        setTxtParsed(result);
        addToast({
          type: 'success',
          title: 'Arquivo analisado',
          description: `${result.validPunchCount} batidas lidas. Confira abaixo o que é novo e o que já existe.`,
        });
      }
    } catch {
      addToast({ type: 'error', title: 'Erro ao ler o arquivo TXT' });
    } finally {
      setTxtParsing(false);
    }
  };

  const confirmTxtImport = () => {
    if (!txtParsed || !diffPreview) return;

    const newOperators: Omit<Operator, 'id'>[] = [];
    if (autoCreateOps) {
      for (const emp of txtParsed.employees) {
        if (ignoredSet.has(emp.timeclockId.trim())) continue;
        if (!emp.matchedOperator) {
          newOperators.push({
            name: emp.formattedName,
            badge: `REL-${emp.timeclockId.padStart(3, '0')}`,
            timeclockId: emp.timeclockId,
            role: 'Operador / Produção',
            sector: 'Produção',
            shiftId: state.workShifts[0]?.id,
            contractType: 'CLT',
            hourlyRate: 88,
            salaryHourlyRate: 30,
            overtimePercentage: 50,
            status: 'Ativo',
          });
        }
      }
    }

    importTimeclockBatch(diffPreview.activeRecords, newOperators, updateModifiedDays);
    const latestMonth = txtParsed.monthsDetected[0];
    setTxtParsed(null);
    onImported(latestMonth);
  };

  // Excel handlers
  const handleExcelFile = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      const sheet = wb.Sheets[firstSheet];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rows.length === 0) {
        addToast({ type: 'warning', title: 'Planilha vazia' });
        return;
      }
      const headers = Object.keys(rows[0]);
      setExcelFileName(file.name);
      setExcelHeaders(headers);
      setExcelRows(rows);

      const findCol = (patterns: string[]) =>
        headers.find((h) => patterns.some((p) => h.toLowerCase().includes(p))) || '';

      setMapping({
        badge: findCol(['matr', 'badge', 'id', 'enno', 'cod']),
        employeeName: findCol(['nome', 'colab', 'func', 'name']),
        date: findCol(['data', 'date', 'dia']),
        clockIn: findCol(['entrada', 'in', 'inicio']),
        clockOut: findCol(['saida', 'saída', 'out', 'fim']),
        workedHours: findCol(['horas', 'trab', 'worked', 'total']),
        overtimeHours: findCol(['extra', 'overtime', 'he']),
        lateMinutes: findCol(['atraso', 'late']),
        absence: findCol(['falta', 'absence']),
      });
    } catch {
      addToast({ type: 'error', title: 'Não foi possível ler a planilha Excel' });
    }
  };

  const confirmExcelImport = () => {
    if (!mapping.employeeName || !mapping.date) {
      addToast({ type: 'warning', title: 'Mapeie pelo menos Colaborador e Data' });
      return;
    }

    const parsed: Omit<TimesheetRecord, 'id'>[] = [];
    for (const row of excelRows) {
      const date = normalizeDateCell(row[mapping.date]);
      const name = String(row[mapping.employeeName] || '').trim();
      if (!date || !name) continue;

      const badgeRaw = mapping.badge ? String(row[mapping.badge] || '').trim() : '';
      const matchedOp = state.operators.find(
        (o) =>
          (badgeRaw && o.badge.toLowerCase() === badgeRaw.toLowerCase()) ||
          o.name.toLowerCase() === name.toLowerCase()
      );
      const badge = badgeRaw || matchedOp?.badge || `IMP-${name.slice(0, 4).toUpperCase()}`;

      const absVal = mapping.absence ? String(row[mapping.absence] || '').toLowerCase() : '';
      const absence = ['sim', 's', 'true', '1', 'falta', 'x'].includes(absVal);

      parsed.push({
        badge,
        employeeName: matchedOp?.name || name,
        date,
        clockIn: absence ? '' : String(row[mapping.clockIn] || '').trim(),
        clockOut: absence ? '' : String(row[mapping.clockOut] || '').trim(),
        workedHours: absence ? 0 : parseNumberOrZero(row[mapping.workedHours]),
        overtimeHours: absence ? 0 : parseNumberOrZero(row[mapping.overtimeHours]),
        lateMinutes: absence ? 0 : parseNumberOrZero(row[mapping.lateMinutes]),
        absence,
        source: 'excel',
      });
    }

    if (parsed.length === 0) {
      addToast({ type: 'warning', title: 'Nenhum registro válido encontrado na planilha' });
      return;
    }

    importTimesheetRecords(parsed);
    const latestMonth = parsed
      .map((r) => r.date.slice(0, 7))
      .sort()
      .reverse()[0];
    setExcelRows([]);
    setExcelFileName('');
    onImported(latestMonth);
  };

  const downloadExcelTemplate = () => {
    const sample = state.operators.slice(0, 3).map((op) => ({
      Matrícula: op.badge,
      Colaborador: op.name,
      Data: new Date().toISOString().slice(0, 10),
      Entrada: '07:00',
      Saída: '17:00',
      'Horas Trabalhadas': 9,
      'Horas Extras': 0,
      'Atraso (min)': 0,
      Falta: 'Não',
    }));
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'EspelhoPonto');
    XLSX.writeFile(wb, 'modelo_espelho_ponto_mandre.xlsx');
  };

  const headerControls = (
    <>
      <div className="inline-flex bg-slate-100 p-0.5 rounded-xl gap-0.5">
        <button
          type="button"
          onClick={() => setMode('txt')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
            mode === 'txt'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          AGL_001.TXT
        </button>
        <button
          type="button"
          onClick={() => setMode('excel')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
            mode === 'excel'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Excel
        </button>
      </div>

      {state.timesheetRecords.length > 0 && (
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                `Deseja limpar todos os ${state.timesheetRecords.length} registros de ponto importados?`
              )
            ) {
              clearTimesheetRecords();
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition"
          title="Limpar todos os registros importados"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Limpar ({state.timesheetRecords.length})</span>
        </button>
      )}
      {(state.operators.length > 0 || state.workShifts.length > 0 || state.timesheetRecords.length > 0) && (
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Limpar colaboradores, turnos e todos os registros de ponto? Esta ação não apaga ordens de serviço nem financeiro.')) {
              clearHrData();
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-amber-200 text-amber-700 hover:bg-amber-50 text-xs font-bold transition"
          title="Preparar o RH para uma nova importação"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Limpar RH</span>
        </button>
      )}
    </>
  );

  return (
    <div className="space-y-3">
      {headerEl && createPortal(headerControls, headerEl)}

      {/* MODO TXT — AGL_001.TXT */}
      {mode === 'txt' && (
        <div className="space-y-3">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleTxtFile(f);
            }}
            className="block bg-white rounded-xl border-2 border-dashed border-blue-300 hover:border-blue-500 hover:bg-blue-50/30 transition p-6 text-center cursor-pointer"
          >
            <input
              type="file"
              accept=".txt,.tsv,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleTxtFile(f);
                e.target.value = '';
              }}
            />
            <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-2.5">
              <Upload className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">
              {txtParsing
                ? 'Analisando batidas do relógio de ponto...'
                : 'Arraste o arquivo AGL_001.TXT aqui ou clique para selecionar'}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl mx-auto">
              <strong>Importação Incremental Inteligente:</strong> pode subir arquivos com meses sobrepostos sem medo. Registros idênticos (mesmo colaborador, dia e batidas) são{' '}
              <strong>automaticamente ignorados</strong> — apenas dias novos ou batidas atualizadas entram no SQLite.
            </p>
          </label>

          {/* Prévia da Importação TXT */}
          {txtParsed && diffPreview && (
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Análise Incremental — {txtParsed.fileName}
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500">
                  {txtParsed.totalLinesScanned.toLocaleString('pt-BR')} linhas lidas ·{' '}
                  <strong className="text-slate-800">
                    {txtParsed.validPunchCount.toLocaleString('pt-BR')} batidas válidas
                  </strong>{' '}
                  · {txtParsed.monthsDetected.length} mês(es)
                </span>
              </div>

              {/* 4 Cards de Diff Incremental */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5">
                  <span className="text-[10px] font-semibold text-emerald-700 uppercase flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Novos Registros
                  </span>
                  <p className="text-lg font-extrabold text-emerald-900">
                    +{diffPreview.newCount}
                  </p>
                  <p className="text-[10px] text-emerald-700">Serão inseridos</p>
                </div>

                <div className="rounded-lg bg-blue-50 border border-blue-200 p-2.5">
                  <span className="text-[10px] font-semibold text-blue-700 uppercase flex items-center gap-1">
                    <RefreshCw className="w-3 h-3" /> Dias Atualizados
                  </span>
                  <p className="text-lg font-extrabold text-blue-900">
                    {diffPreview.updatedCount}
                  </p>
                  <p className="text-[10px] text-blue-700">Novas batidas no mesmo dia</p>
                </div>

                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase flex items-center gap-1">
                    <SkipForward className="w-3 h-3" /> Idênticos Ignorados
                  </span>
                  <p className="text-lg font-extrabold text-slate-800">
                    {diffPreview.identicalCount}
                  </p>
                  <p className="text-[10px] text-slate-500">Sem duplicação</p>
                </div>

                <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5">
                  <span className="text-[10px] font-semibold text-amber-700 uppercase flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Ignorados (Filtro ID)
                  </span>
                  <p className="text-lg font-extrabold text-amber-900">
                    {diffPreview.ignoredByEmployeeCount}
                  </p>
                  <p className="text-[10px] text-amber-700">
                    <Calendar className="w-2.5 h-2.5 inline mr-0.5" />
                    {txtParsed.monthsDetected[txtParsed.monthsDetected.length - 1]} a{' '}
                    {txtParsed.monthsDetected[0]}
                  </p>
                </div>
              </div>

              {/* Seleção de Colaboradores (permite ignorar sócio/diretoria permanentemente) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-800">
                    Colaboradores no Arquivo (desmarque quem não deve entrar no RH, ex.: Diretoria)
                  </h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {txtParsed.employees.map((emp) => {
                    const isIgnored = ignoredSet.has(emp.timeclockId.trim());
                    return (
                      <div
                        key={emp.timeclockId}
                        onClick={() => toggleIgnoredTimeclockId(emp.timeclockId)}
                        className={`rounded-lg border p-2.5 text-xs cursor-pointer transition select-none ${
                          isIgnored
                            ? 'bg-slate-100 border-slate-300 opacity-65'
                            : emp.matchedOperator
                            ? 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-400'
                            : 'bg-amber-50/60 border-amber-200 hover:border-amber-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <label className="inline-flex items-center gap-1.5 font-bold text-slate-900 truncate cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!isIgnored}
                              onChange={() => {}}
                              className="rounded border-slate-300 text-blue-600"
                            />
                            <span className="truncate">{emp.formattedName}</span>
                          </label>
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] font-bold text-slate-700 shrink-0">
                            <Fingerprint className="w-2.5 h-2.5 text-blue-600" />
                            {emp.timeclockId}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {emp.totalDays} dias · {emp.totalPunches} batidas
                          {emp.inconsistentDays > 0 && ` · ${emp.inconsistentDays} pend.`}
                        </p>
                        <p
                          className={`text-[10px] font-semibold mt-1 flex items-center gap-1 ${
                            isIgnored
                              ? 'text-slate-500'
                              : emp.matchedOperator
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {isIgnored ? (
                            <>
                              <Ban className="w-3 h-3" /> Ignorado no RH (salvo no SQLite)
                            </>
                          ) : emp.matchedOperator ? (
                            `✓ Vinculado (${emp.matchedOperator.badge})`
                          ) : (
                            '+ Novo colaborador (será criado)'
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Amostra das últimas 8 diárias ativas */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-2.5 py-2">Colaborador</th>
                      <th className="px-2.5 py-2">Data</th>
                      <th className="px-2.5 py-2">Batidas do Dia</th>
                      <th className="px-2.5 py-2 text-right">Horas</th>
                      <th className="px-2.5 py-2 text-right">Extras</th>
                      <th className="px-2.5 py-2 text-right">Atraso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {diffPreview.activeRecords.slice(-8).reverse().map((r, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-2.5 py-1.5 font-semibold text-slate-800">
                          {r.employeeName}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-slate-600">
                          {formatDate(r.date)}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                          {(r.punches || []).join('  •  ')}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-bold text-slate-900">
                          {formatHoursDecimal(r.workedHours)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-semibold text-amber-700">
                          {r.overtimeHours > 0 ? `+${formatHoursDecimal(r.overtimeHours)}` : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-semibold text-red-600">
                          {(r.lateMinutes || 0) > 0 ? `${r.lateMinutes}m` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Opções e Botão Confirmar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoCreateOps}
                      onChange={(e) => setAutoCreateOps(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    Cadastrar novos colaboradores marcados
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={updateModifiedDays}
                      onChange={(e) => setUpdateModifiedDays(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    Atualizar dia se houver novas batidas
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTxtParsed(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={diffPreview.newCount === 0 && diffPreview.updatedCount === 0}
                    onClick={confirmTxtImport}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {diffPreview.newCount === 0 && diffPreview.updatedCount === 0
                      ? 'Tudo já está sincronizado'
                      : `Aplicar ${diffPreview.newCount} Novo(s) e ${diffPreview.updatedCount} Atualizado(s)`}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODO EXCEL */}
      {mode === 'excel' && (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Importar Planilha Excel</h3>
              <p className="text-xs text-slate-500">
                Envie arquivos .xlsx ou .xls já consolidados por dia.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar Modelo (.xlsx)
            </button>
          </div>

          <label className="block border-2 border-dashed border-emerald-300 hover:border-emerald-500 rounded-xl p-5 text-center cursor-pointer transition">
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleExcelFile(f);
                e.target.value = '';
              }}
            />
            <FileSpreadsheet className="w-8 h-8 text-emerald-600 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-slate-800">
              {excelFileName || 'Clique para selecionar uma planilha Excel (.xlsx / .xls)'}
            </p>
          </label>

          {excelRows.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {(
                  [
                    ['badge', 'Matrícula'],
                    ['employeeName', 'Colaborador *'],
                    ['date', 'Data *'],
                    ['clockIn', 'Entrada'],
                    ['clockOut', 'Saída'],
                    ['workedHours', 'Horas Trabalhadas'],
                    ['overtimeHours', 'Horas Extras'],
                    ['lateMinutes', 'Atraso (min)'],
                    ['absence', 'Falta'],
                  ] as [keyof ColumnMapping, string][]
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block font-semibold text-slate-700 mb-1">{label}</label>
                    <select
                      value={mapping[field]}
                      onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="">(Ignorar)</option>
                      {excelHeaders.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setExcelRows([]);
                    setExcelFileName('');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmExcelImport}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Importar {excelRows.length} Linhas
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
