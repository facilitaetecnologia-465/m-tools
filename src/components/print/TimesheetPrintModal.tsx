import React, { useEffect, useMemo, useState } from 'react';
import { Printer, Save, Calendar, DollarSign, Clock } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Operator, TimesheetRecord } from '../../types';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatHoursDecimal } from '../../utils/format';

interface TimesheetPrintModalProps {
  open: boolean;
  onClose: () => void;
  employeeName: string;
  badge: string;
  month: string; // YYYY-MM
  records: TimesheetRecord[];
  operator?: Operator;
}

const MONTH_NAMES = [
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

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const TimesheetPrintModal: React.FC<TimesheetPrintModalProps> = ({
  open,
  onClose,
  employeeName,
  badge,
  month,
  records,
  operator,
}) => {
  const { saveOperator, addToast } = useApp();

  const resolvedMonth = useMemo(() => {
    if (month && /^\d{4}-\d{2}$/.test(month)) return month;
    const first = records[0]?.date;
    return first ? first.slice(0, 7) : new Date().toISOString().slice(0, 7);
  }, [month, records]);

  const [salaryRate, setSalaryRate] = useState<number>(operator?.salaryHourlyRate ?? 30);
  const [overtimePct, setOvertimePct] = useState<number>(operator?.contractType === 'PJ' ? 0 : (operator?.overtimePercentage ?? 50));

  useEffect(() => {
    setSalaryRate(operator?.salaryHourlyRate ?? 30);
    setOvertimePct(operator?.contractType === 'PJ' ? 0 : (operator?.overtimePercentage ?? 50));
  }, [operator, open]);

  const [yearNum, monthNum] = resolvedMonth.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate(); // 28, 29, 30 ou 31 dias
  const monthLabel = `${MONTH_NAMES[(monthNum || 1) - 1]} / ${yearNum}`;

  const dailyRows = useMemo(() => {
    const byDate = new Map<string, TimesheetRecord>();
    records.forEach((r) => {
      if (r.date.startsWith(resolvedMonth)) {
        byDate.set(r.date, r);
      }
    });

    const rows: {
      day: number;
      dateStr: string;
      weekday: string;
      isWeekend: boolean;
      record?: TimesheetRecord;
      normalHours: number;
      overtimeHours: number;
      totalHours: number;
      statusLabel: string;
    }[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = new Date(yearNum, monthNum - 1, d).getDay();
      const isWeekend = dow === 0 || dow === 6;
      const rec = byDate.get(dateStr);

      if (rec) {
        const ot = operator?.contractType === 'PJ' ? 0 : Math.max(0, rec.overtimeHours || 0);
        const total = Math.max(0, rec.workedHours || 0);
        const normal = rec.absence ? 0 : Math.max(0, total - ot);
        rows.push({
          day: d,
          dateStr,
          weekday: WEEKDAYS[dow],
          isWeekend,
          record: rec,
          normalHours: normal,
          overtimeHours: rec.absence ? 0 : ot,
          totalHours: rec.absence ? 0 : total,
          statusLabel: rec.absence ? 'Falta' : ot > 0 ? 'Normal + Extra' : 'Normal',
        });
      } else {
        rows.push({
          day: d,
          dateStr,
          weekday: WEEKDAYS[dow],
          isWeekend,
          normalHours: 0,
          overtimeHours: 0,
          totalHours: 0,
          statusLabel: dow === 0 ? 'Domingo' : dow === 6 ? 'Sábado' : '—',
        });
      }
    }

    return rows;
  }, [records, resolvedMonth, daysInMonth, yearNum, monthNum]);

  const totals = useMemo(() => {
    let daysWorked = 0;
    let absences = 0;
    let totalNormalHours = 0;
    let totalOvertimeHours = 0;

    dailyRows.forEach((row) => {
      if (row.record) {
        if (row.record.absence) {
          absences += 1;
        } else {
          daysWorked += 1;
          totalNormalHours += row.normalHours;
          totalOvertimeHours += row.overtimeHours;
        }
      }
    });

    const totalHours = totalNormalHours + totalOvertimeHours;
    const overtimeHourlyRate = salaryRate * (1 + overtimePct / 100);
    const normalPay = totalNormalHours * salaryRate;
    const overtimePay = totalOvertimeHours * overtimeHourlyRate;
    const totalToReceive = normalPay + overtimePay;

    return {
      daysWorked,
      absences,
      totalNormalHours,
      totalOvertimeHours,
      totalHours,
      overtimeHourlyRate,
      normalPay,
      overtimePay,
      totalToReceive,
    };
  }, [dailyRows, salaryRate, overtimePct]);

  const handleSaveRatesToOperator = () => {
    if (!operator) return;
    saveOperator({
      ...operator,
      salaryHourlyRate: salaryRate,
      overtimePercentage: overtimePct,
    });
  };

  const handlePrint = () => {
    const logoUrl = `${window.location.origin}/logo-mandre.png`;
    const tableRowsHtml = dailyRows
      .map((row) => {
        const rowClass = row.record?.absence
          ? 'row-absence'
          : row.isWeekend && !row.record
          ? 'row-weekend'
          : row.overtimeHours > 0
          ? 'row-overtime'
          : '';
        return `
          <tr class="${rowClass}">
            <td class="c mono bold">${String(row.day).padStart(2, '0')}</td>
            <td class="c">${row.weekday}</td>
            <td class="c mono punches">${escapeHtml((row.record?.punches?.length ? row.record.punches : [row.record?.clockIn, row.record?.clockOut]).filter(Boolean).join(' · ') || '—')}</td>
            <td class="r mono">${row.normalHours > 0 ? formatHoursDecimal(row.normalHours) : '—'}</td>
            <td class="r mono ${row.overtimeHours > 0 ? 'ot-val' : ''}">${
          row.overtimeHours > 0 ? formatHoursDecimal(row.overtimeHours) : '—'
        }</td>
            <td class="r mono bold">${row.totalHours > 0 ? formatHoursDecimal(row.totalHours) : '—'}</td>
            <td class="c ${row.record?.absence ? 'abs-text' : ''}">${escapeHtml(row.statusLabel)}</td>
          </tr>
        `;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Espelho de Ponto — ${escapeHtml(employeeName)} (${monthLabel})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 7mm 9mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      font-family: 'Segoe UI', Inter, Arial, Helvetica, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 9.5px;
      line-height: 1.25;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      border: 1.8px solid #0b192c;
      border-radius: 5px;
      padding: 6px 10px;
      background: #f8fafc;
      margin-bottom: 6px;
    }

    .brand-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .logo-print {
      height: 38px;
      width: auto;
      object-fit: contain;
      display: block;
    }

    .brand {
      font-size: 13.5px;
      font-weight: 800;
      color: #0b192c;
      letter-spacing: 0.3px;
    }

    .sub {
      font-size: 9px;
      color: #475569;
      margin-top: 1px;
    }

    .month-badge {
      background: #0b192c;
      color: #ffffff;
      padding: 5px 11px;
      border-radius: 5px;
      text-align: right;
    }

    .month-title {
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
    }

    .month-sub {
      font-size: 8.5px;
      color: #cbd5e1;
    }

    .emp-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 6px;
      table-layout: fixed;
    }

    .emp-grid td {
      border: 1px solid #cbd5e1;
      padding: 4px 7px;
      background: #ffffff;
    }

    .lbl {
      font-size: 7.5px;
      text-transform: uppercase;
      font-weight: 700;
      color: #64748b;
    }

    .val {
      font-size: 10px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 1px;
    }

    .days-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 8.7px;
      margin-bottom: 7px;
    }

    .days-table th {
      background: #0b192c;
      color: #ffffff;
      font-weight: 700;
      font-size: 8px;
      text-transform: uppercase;
      padding: 4px 5px;
      border: 1px solid #0b192c;
    }

    .days-table td {
      border: 1px solid #cbd5e1;
      padding: 2.3px 5px;
    }

    .row-weekend td {
      background: #f1f5f9;
      color: #64748b;
    }

    .row-absence td {
      background: #fef2f2;
    }

    .row-overtime td {
      background: #f0fdf4;
    }

    .c { text-align: center; }
    .r { text-align: right; }
    .bold { font-weight: 700; }
    .mono { font-family: Consolas, 'Courier New', monospace; }
    .ot-val { color: #047857; font-weight: 700; }
    .abs-text { color: #b91c1c; font-weight: 700; }

    /* Relatório Financeiro de Valores a Receber */
    .pay-box {
      border: 1.5px solid #0b192c;
      border-radius: 5px;
      overflow: hidden;
      margin-bottom: 10px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .pay-head {
      background: #0b192c;
      color: #ffffff;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 4px 9px;
      letter-spacing: 0.3px;
    }

    .pay-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5px;
    }

    .pay-table th {
      background: #f1f5f9;
      color: #334155;
      font-size: 8px;
      text-transform: uppercase;
      padding: 4px 8px;
      border-bottom: 1px solid #cbd5e1;
      text-align: left;
    }

    .pay-table td {
      padding: 4.5px 8px;
      border-bottom: 1px solid #e2e8f0;
    }

    .pay-total-row td {
      background: #eff6ff;
      border-top: 1.5px solid #1e3a8a;
      border-bottom: none;
      font-size: 11px;
      font-weight: 800;
      color: #1e3a8a;
      padding: 6px 8px;
    }

    .kpis-inline {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      background: #f8fafc;
      border-bottom: 1px solid #cbd5e1;
      padding: 4px 9px;
      font-size: 9px;
    }

    .sign-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 28px;
      margin-top: 16px;
      page-break-inside: avoid;
    }

    .sign-line {
      border-top: 1px solid #334155;
      padding-top: 3px;
      text-align: center;
      font-size: 8.5px;
      color: #475569;
    }

    .foot-note {
      margin-top: 6px;
      text-align: center;
      font-size: 7.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-wrap">
      <img src="${logoUrl}" alt="M.André Tools Ferramentaria" class="logo-print" />
      <div>
        <div class="brand">M.ANDRÉ TOOLS — FERRAMENTARIA</div>
        <div class="sub">Espelho de Ponto Mensal (${daysInMonth} dias) &amp; Demonstrativo de Horas a Receber</div>
      </div>
    </div>
    <div class="month-badge">
      <div class="month-title">${escapeHtml(monthLabel)}</div>
      <div class="month-sub">Emissão: ${new Date().toLocaleDateString('pt-BR')}</div>
    </div>
  </div>

  <table class="emp-grid">
    <tr>
      <td style="width:36%;">
        <div class="lbl">Colaborador</div>
        <div class="val">${escapeHtml(employeeName)}</div>
      </td>
      <td style="width:16%;">
        <div class="lbl">Matrícula</div>
        <div class="val mono">${escapeHtml(badge || '—')}</div>
      </td>
      <td style="width:24%;">
        <div class="lbl">Função</div>
        <div class="val">${escapeHtml(operator?.role || 'Produção / Ferramentaria')}</div>
      </td>
      <td style="width:12%;">
        <div class="lbl">Valor Hora</div>
        <div class="val mono">${formatCurrency(salaryRate)}</div>
      </td>
      <td style="width:12%;">
        <div class="lbl">Hora Extra</div>
        <div class="val mono">+${overtimePct}%</div>
      </td>
    </tr>
  </table>

  <table class="days-table">
    <thead>
      <tr>
        <th style="width:7%;">Dia</th>
        <th style="width:8%;">Sem.</th>
        <th style="width:26%;">Batidas do dia</th>
        <th style="width:14%;text-align:right;">H. Normais</th>
        <th style="width:14%;text-align:right;">H. Extras</th>
        <th style="width:14%;text-align:right;">Total Dia</th>
        <th style="width:17%;">Situação</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
  </table>

  <div class="pay-box">
    <div class="pay-head">Relatório Demonstrativo de Horas e Valor a Receber — ${escapeHtml(monthLabel)}</div>
    <div class="kpis-inline">
      <span><strong>Dias Trabalhados:</strong> ${totals.daysWorked}</span>
      <span><strong>Faltas:</strong> ${totals.absences}</span>
      <span><strong>Total Horas Normais:</strong> ${formatHoursDecimal(totals.totalNormalHours)}</span>
      <span><strong>Total Horas Extras:</strong> ${formatHoursDecimal(totals.totalOvertimeHours)}</span>
      <span><strong>Total Geral Horas:</strong> ${formatHoursDecimal(totals.totalHours)}</span>
    </div>
    <table class="pay-table">
      <thead>
        <tr>
          <th>Descrição do Provento</th>
          <th style="text-align:right;">Quantidade de Horas</th>
          <th style="text-align:right;">Valor Unitário (R$/h)</th>
          <th style="text-align:right;">Subtotal (R$)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="bold">Horas Normais Trabalhadas</td>
          <td class="r mono">${formatHoursDecimal(totals.totalNormalHours)} (${totals.totalNormalHours.toFixed(2)}h)</td>
          <td class="r mono">${formatCurrency(salaryRate)}/h</td>
          <td class="r mono bold">${formatCurrency(totals.normalPay)}</td>
        </tr>
        <tr>
          <td class="bold">Horas Extras (+${overtimePct}%)</td>
          <td class="r mono ot-val">${formatHoursDecimal(totals.totalOvertimeHours)} (${totals.totalOvertimeHours.toFixed(2)}h)</td>
          <td class="r mono">${formatCurrency(totals.overtimeHourlyRate)}/h</td>
          <td class="r mono bold ot-val">${formatCurrency(totals.overtimePay)}</td>
        </tr>
        <tr class="pay-total-row">
          <td colspan="3">VALOR BRUTO ESTIMADO A RECEBER (HORAS NORMAIS + EXTRAS)</td>
          <td class="r mono">${formatCurrency(totals.totalToReceive)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div class="sign-grid">
    <div class="sign-line">Assinatura do Colaborador — ${escapeHtml(employeeName)}</div>
    <div class="sign-line">Responsável RH / Mandre Ferramentaria</div>
  </div>
  <div class="foot-note">Documento demonstrativo de conferência de ponto e cálculo de horas. Valores sujeitos a descontos legais em folha.</div>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      addToast({ type: 'error', title: 'Erro ao preparar folha A4 de impressão.' });
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = async () => {
      try {
        const imgs = Array.from(doc.querySelectorAll('img'));
        await Promise.all(
          imgs.map((img) => {
            if (img.complete && img.naturalWidth > 0) {
              return img.decode ? img.decode().catch(() => undefined) : Promise.resolve();
            }
            return new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            });
          })
        );
      } catch {
        // segue para impressão
      }
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1200);
        }
      }, 150);
    };

    setTimeout(triggerPrint, 80);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Imprimir Espelho de Ponto — ${employeeName}`}
      subtitle={`Folha A4 completa (${daysInMonth} dias de ${monthLabel}) + Relatório de Valor a Receber`}
      size="xl"
      footer={
        <>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-100"
          >
            Fechar
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm"
          >
            <Printer className="w-4 h-4" />
            Imprimir Folha A4
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Parâmetros & Resumo Financeiro */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              Parâmetros de Cálculo do Colaborador
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Valor Hora (R$/h)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={salaryRate}
                  onChange={(e) => setSalaryRate(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono-num font-bold text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  % Hora Extra
                </label>
                <input
                  type="number"
                  min="0"
                  max="200"
                  step="5"
                  value={overtimePct}
                  onChange={(e) => setOvertimePct(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono-num font-bold text-sm"
                />
              </div>
            </div>

            {operator && (
              <button
                type="button"
                onClick={handleSaveRatesToOperator}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                Salvar valores no cadastro de {operator.name.split(' ')[0]}
              </button>
            )}
          </div>

          {/* Demonstrativo de Valores a Receber */}
          <div className="rounded-2xl border-2 border-[#0b192c] overflow-hidden bg-white">
            <div className="bg-[#0b192c] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
              <span>Demonstrativo a Receber</span>
              <span className="text-sky-300">{monthLabel}</span>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Dias trabalhados / Faltas</span>
                <span className="font-bold font-mono-num text-slate-900">
                  {totals.daysWorked} dias •{' '}
                  <span className={totals.absences > 0 ? 'text-red-600' : 'text-slate-600'}>
                    {totals.absences} falta(s)
                  </span>
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100">
                <div>
                  <div className="font-semibold text-slate-800">Horas Normais</div>
                  <div className="text-[11px] text-slate-500 font-mono-num">
                    {formatHoursDecimal(totals.totalNormalHours)} × {formatCurrency(salaryRate)}/h
                  </div>
                </div>
                <span className="font-bold font-mono-num text-slate-900 text-sm">
                  {formatCurrency(totals.normalPay)}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100">
                <div>
                  <div className="font-semibold text-emerald-800">
                    Horas Extras (+{overtimePct}%)
                  </div>
                  <div className="text-[11px] text-emerald-700 font-mono-num">
                    {formatHoursDecimal(totals.totalOvertimeHours)} ×{' '}
                    {formatCurrency(totals.overtimeHourlyRate)}/h
                  </div>
                </div>
                <span className="font-bold font-mono-num text-emerald-700 text-sm">
                  {formatCurrency(totals.overtimePay)}
                </span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-sm font-extrabold text-[#0b192c]">TOTAL A RECEBER</span>
                <span className="text-xl font-extrabold font-mono-num text-blue-700">
                  {formatCurrency(totals.totalToReceive)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Pré-visualização da Folha A4 (todos os dias do mês) */}
        <div className="lg:col-span-7 bg-slate-200/80 rounded-2xl border border-slate-300 p-4 max-h-[60vh] overflow-y-auto">
          <div className="bg-white rounded-lg shadow-md border border-slate-300 p-3.5 space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#0b192c] pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/logo-mandre.png"
                  alt="M.André Tools"
                  className="h-8 w-auto object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-extrabold text-[#0b192c] text-xs truncate">
                    M.ANDRÉ TOOLS — FERRAMENTARIA
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
                    <Calendar className="w-3 h-3 shrink-0" /> Espelho de Ponto ({daysInMonth} dias) — {employeeName}{' '}
                    ({badge})
                  </div>
                </div>
              </div>
              <span className="px-2 py-1 rounded bg-[#0b192c] text-white text-[10px] font-bold shrink-0">
                {monthLabel}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[10px]">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="py-1 px-1.5 text-center">Dia</th>
                    <th className="py-1 px-1.5 text-center">Sem.</th>
                    <th className="py-1 px-1.5 text-center">Batidas do dia</th>
                    <th className="py-1 px-1.5 text-right">H. Normais</th>
                    <th className="py-1 px-1.5 text-right">H. Extras</th>
                    <th className="py-1 px-1.5 text-right">Total</th>
                    <th className="py-1 px-1.5 text-center">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {dailyRows.map((row) => (
                    <tr
                      key={row.day}
                      className={
                        row.record?.absence
                          ? 'bg-red-50'
                          : row.isWeekend && !row.record
                          ? 'bg-slate-100 text-slate-400'
                          : row.overtimeHours > 0
                          ? 'bg-emerald-50/60'
                          : ''
                      }
                    >
                      <td className="py-0.5 px-1.5 text-center font-mono-num font-bold">
                        {String(row.day).padStart(2, '0')}
                      </td>
                      <td className="py-0.5 px-1.5 text-center">{row.weekday}</td>
                      <td className="py-0.5 px-1.5 text-center font-mono-num">
                        {(row.record?.punches?.length ? row.record.punches : [row.record?.clockIn, row.record?.clockOut]).filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="py-0.5 px-1.5 text-right font-mono-num">
                        {row.normalHours > 0 ? formatHoursDecimal(row.normalHours) : '—'}
                      </td>
                      <td className="py-0.5 px-1.5 text-right font-mono-num font-bold text-emerald-700">
                        {row.overtimeHours > 0 ? formatHoursDecimal(row.overtimeHours) : '—'}
                      </td>
                      <td className="py-0.5 px-1.5 text-right font-mono-num font-bold">
                        {row.totalHours > 0 ? formatHoursDecimal(row.totalHours) : '—'}
                      </td>
                      <td
                        className={`py-0.5 px-1.5 text-center ${
                          row.record?.absence ? 'text-red-600 font-bold' : ''
                        }`}
                      >
                        {row.statusLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded p-2 text-xs font-bold text-blue-900">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Total: {formatHoursDecimal(totals.totalHours)} ({formatHoursDecimal(totals.totalOvertimeHours)}{' '}
                extras)
              </span>
              <span className="font-mono-num">
                A Receber: {formatCurrency(totals.totalToReceive)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
