import { Operator, TimesheetRecord, WorkShift } from '../types';

export interface ParsedTimeclockEmployee {
  timeclockId: string; // EnNo
  rawName: string;
  formattedName: string;
  matchedOperator?: Operator;
  totalPunches: number;
  totalDays: number;
  inconsistentDays: number;
}

export interface ParsedTimeclockResult {
  fileName: string;
  totalLinesScanned: number;
  validPunchCount: number;
  employees: ParsedTimeclockEmployee[];
  monthsDetected: string[]; // YYYY-MM ordenados desc
  records: Omit<TimesheetRecord, 'id'>[];
  inconsistentCount: number;
}

/**
 * Converte HH:mm em minutos desde 00:00
 */
export function timeToMinutes(hhmm: string): number {
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

/**
 * Normaliza nome para comparação (remove acentos, espaços extras, caixa baixa)
 */
export function normalizeNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formata nome vindo em minúsculas do relógio (ex: "rogerio f da silva" -> "Rogério F da Silva" / Title Case)
 */
export function toTitleCaseName(name: string): string {
  const prepositions = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
  return name
    .trim()
    .split(/\s+/)
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && prepositions.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Encontra o operador correspondente por timeclockId (EnNo) ou nome normalizado
 */
export function findMatchingOperator(
  timeclockId: string,
  rawName: string,
  operators: Operator[]
): Operator | undefined {
  const cleanId = timeclockId.trim().replace(/^0+/, '') || timeclockId.trim();
  const byId = operators.find((op) => {
    if (!op.timeclockId) return false;
    const opClean = op.timeclockId.trim().replace(/^0+/, '') || op.timeclockId.trim();
    return opClean === cleanId;
  });
  if (byId) return byId;

  const key = normalizeNameKey(rawName);
  if (!key) return undefined;
  return operators.find((op) => {
    const opKey = normalizeNameKey(op.name);
    return opKey === key || opKey.includes(key) || key.includes(opKey);
  });
}

/**
 * Calcula horas trabalhadas, intervalo de almoço, atraso, hora extra e inconsistência
 * a partir de uma lista ordenada de batidas (HH:mm) e do Turno (WorkShift) opcional.
 */
export function computeDayMetricsFromPunches(
  punches: string[],
  shift?: WorkShift,
  isPJ = false
): {
  clockIn: string;
  clockOut: string;
  workedHours: number;
  overtimeHours: number;
  lateMinutes: number;
  lunchMinutes: number;
  inconsistent: boolean;
  autoNote?: string;
} {
  if (punches.length === 0) {
    return {
      clockIn: '',
      clockOut: '',
      workedHours: 0,
      overtimeHours: 0,
      lateMinutes: 0,
      lunchMinutes: 0,
      inconsistent: false,
    };
  }

  const sorted = [...punches].sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
  // Remove batidas duplicadas acidentais dentro de 2 minutos
  const deduped: string[] = [];
  for (const p of sorted) {
    if (deduped.length === 0) {
      deduped.push(p);
    } else {
      const prevMin = timeToMinutes(deduped[deduped.length - 1]);
      const currMin = timeToMinutes(p);
      if (currMin - prevMin > 2) {
        deduped.push(p);
      }
    }
  }

  const clockIn = deduped[0];
  const clockOut = deduped.length >= 2 ? deduped[deduped.length - 1] : '';
  const inconsistent = deduped.length % 2 !== 0;

  // Pareamento cronológico: (0->1), (2->3), (4->5)...
  let workedMinutes = 0;
  for (let i = 0; i + 1 < deduped.length; i += 2) {
    const diff = timeToMinutes(deduped[i + 1]) - timeToMinutes(deduped[i]);
    if (diff > 0) workedMinutes += diff;
  }

  // Intervalo de almoço = tempo entre saída 1 (idx 1) e retorno 2 (idx 2)
  let lunchMinutes = 0;
  if (deduped.length >= 4) {
    const gap = timeToMinutes(deduped[2]) - timeToMinutes(deduped[1]);
    if (gap > 0) lunchMinutes = gap;
  }

  const workedHours = Math.round((workedMinutes / 60) * 100) / 100;

  // Regras do Turno (com padrão 8.8h / tolerância 10 min CLT caso sem turno)
  const expectedDailyHours = shift ? shift.dailyHours : 8.8;
  const toleranceMinutes = shift ? shift.toleranceMinutes : 10;

  let lateMinutes = 0;
  if (!isPJ && shift && shift.startTime) {
    const expectedStart = timeToMinutes(shift.startTime);
    const actualStart = timeToMinutes(clockIn);
    const diffLate = actualStart - expectedStart;
    if (diffLate > toleranceMinutes) {
      lateMinutes = diffLate;
    }
  }

  let overtimeHours = 0;
  if (!isPJ) {
    const extraMinutes = workedMinutes - Math.round(expectedDailyHours * 60);
    if (extraMinutes > toleranceMinutes) {
      overtimeHours = Math.round((extraMinutes / 60) * 100) / 100;
    }
  }

  let autoNote: string | undefined;
  if (inconsistent) {
    autoNote = `Pendência: ${deduped.length} batida(s) registrada(s) — verificar marcação faltante`;
  }

  return {
    clockIn,
    clockOut,
    workedHours,
    overtimeHours,
    lateMinutes,
    lunchMinutes,
    inconsistent,
    autoNote,
  };
}

/**
 * Faz o parse do arquivo TXT/TSV/CSV exportado pelo relógio de ponto (ex: AGL_001.TXT).
 * Otimizado para arquivos grandes exportados do Excel (1M+ linhas em branco).
 */
export function parseTimeclockTextFile(
  text: string,
  fileName: string,
  operators: Operator[],
  workShifts: WorkShift[]
): ParsedTimeclockResult {
  const lines = text.split(/\r?\n/);
  const totalLinesScanned = lines.length;

  let headerIdx = -1;
  let delimiter = '\t';
  let colEnNo = 2;
  let colName = 3;
  let colDateTime = 10;

  // Detecta cabeçalho nas primeiras 20 linhas não vazias
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;

    if (rawLine.includes('\t')) delimiter = '\t';
    else if (rawLine.includes(';')) delimiter = ';';
    else if (rawLine.includes(',')) delimiter = ',';

    const cols = lines[i].split(delimiter).map((c) => c.trim().toLowerCase());
    const idxEnNo = cols.findIndex((c) => c === 'enno' || c === 'id' || c === 'matricula' || c === 'matrícula');
    const idxName = cols.findIndex((c) => c === 'name' || c === 'nome' || c === 'colaborador');
    const idxDate = cols.findIndex((c) => c === 'datetime' || c === 'datahora' || c === 'data/hora' || c === 'data');

    if (idxEnNo !== -1 && idxDate !== -1) {
      headerIdx = i;
      colEnNo = idxEnNo;
      colName = idxName !== -1 ? idxName : idxEnNo + 1;
      colDateTime = idxDate;
      break;
    }
  }

  // Mapa: EnNo -> { rawName, punchesByDate: Map<YYYY-MM-DD, string[]> }
  const empMap = new Map<
    string,
    { rawName: string; punchCount: number; byDate: Map<string, string[]> }
  >();

  let validPunchCount = 0;
  const startLine = headerIdx >= 0 ? headerIdx + 1 : 0;

  for (let i = startLine; i < lines.length; i++) {
    const line = lines[i];
    // Fast-path para pular 1 milhão de linhas vazias ou só com tabs
    if (!line || line.length < 10) continue;
    if (line.charCodeAt(0) === 9 && line.trim().length === 0) continue;

    const parts = line.split(delimiter);
    if (parts.length <= Math.max(colEnNo, colDateTime)) continue;

    const enNo = (parts[colEnNo] || '').trim();
    const rawName = (parts[colName] || '').trim();
    const rawDateTime = (parts[colDateTime] || '').trim();

    if (!enNo || !rawDateTime) continue;

    // Parse DD/MM/YYYY HH:mm(:ss)? ou YYYY-MM-DD HH:mm(:ss)?
    let isoDate = '';
    let hhmm = '';

    const brMatch = rawDateTime.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
    if (brMatch) {
      isoDate = `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
      hhmm = `${brMatch[4].padStart(2, '0')}:${brMatch[5]}`;
    } else {
      const isoMatch = rawDateTime.match(/^(\d{4})-(\d{2})-(\d{2})[\sT]+(\d{1,2}):(\d{2})/);
      if (isoMatch) {
        isoDate = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
        hhmm = `${isoMatch[4].padStart(2, '0')}:${isoMatch[5]}`;
      }
    }

    if (!isoDate || !hhmm) continue;

    validPunchCount++;
    let emp = empMap.get(enNo);
    if (!emp) {
      emp = { rawName: rawName || `Colaborador ${enNo}`, punchCount: 0, byDate: new Map() };
      empMap.set(enNo, emp);
    } else if (rawName && emp.rawName.startsWith('Colaborador ')) {
      emp.rawName = rawName;
    }

    emp.punchCount++;
    const dayPunches = emp.byDate.get(isoDate);
    if (dayPunches) {
      dayPunches.push(hhmm);
    } else {
      emp.byDate.set(isoDate, [hhmm]);
    }
  }

  const records: Omit<TimesheetRecord, 'id'>[] = [];
  const employees: ParsedTimeclockEmployee[] = [];
  const monthSet = new Set<string>();
  let inconsistentCount = 0;

  const sortedEmpEntries = Array.from(empMap.entries()).sort(
    (a, b) => Number(a[0]) - Number(b[0]) || a[0].localeCompare(b[0])
  );

  for (const [enNo, empData] of sortedEmpEntries) {
    const matchedOp = findMatchingOperator(enNo, empData.rawName, operators);
    const shift = matchedOp?.shiftId
      ? workShifts.find((s) => s.id === matchedOp.shiftId)
      : workShifts[0];

    const formattedName = matchedOp ? matchedOp.name : toTitleCaseName(empData.rawName);
    const badge = matchedOp ? matchedOp.badge : `REL-${enNo.padStart(3, '0')}`;

    let empInconsistent = 0;
    const sortedDates = Array.from(empData.byDate.keys()).sort();

    for (const date of sortedDates) {
      monthSet.add(date.slice(0, 7));
      const rawPunches = empData.byDate.get(date) || [];
      const sortedPunches = [...rawPunches].sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
      const metrics = computeDayMetricsFromPunches(sortedPunches, shift, matchedOp?.contractType === 'PJ');

      if (metrics.inconsistent) {
        empInconsistent++;
        inconsistentCount++;
      }

      records.push({
        badge,
        timeclockId: enNo,
        employeeName: formattedName,
        date,
        clockIn: metrics.clockIn,
        clockOut: metrics.clockOut,
        punches: sortedPunches,
        lunchMinutes: metrics.lunchMinutes,
        workedHours: metrics.workedHours,
        overtimeHours: metrics.overtimeHours,
        lateMinutes: metrics.lateMinutes,
        absence: false,
        inconsistent: metrics.inconsistent,
        notes: metrics.autoNote,
        source: 'txt',
      });
    }

    employees.push({
      timeclockId: enNo,
      rawName: empData.rawName,
      formattedName,
      matchedOperator: matchedOp,
      totalPunches: empData.punchCount,
      totalDays: sortedDates.length,
      inconsistentDays: empInconsistent,
    });
  }

  const monthsDetected = Array.from(monthSet).sort().reverse();

  return {
    fileName,
    totalLinesScanned,
    validPunchCount,
    employees,
    monthsDetected,
    records,
    inconsistentCount,
  };
}

/**
 * Recalcula todos os registros de ponto existentes com base nos Turnos atuais dos colaboradores.
 */
export function recalculateTimesheetWithShifts(
  records: TimesheetRecord[],
  operators: Operator[],
  workShifts: WorkShift[]
): TimesheetRecord[] {
  return records.map((rec) => {
    if (rec.absence) return rec;
    const op =
      operators.find((o) => o.badge === rec.badge) ||
      (rec.timeclockId ? findMatchingOperator(rec.timeclockId, rec.employeeName, operators) : undefined);

    const shift = op?.shiftId
      ? workShifts.find((s) => s.id === op.shiftId)
      : workShifts[0];

    const isPJ = op?.contractType === 'PJ';

    if (rec.punches && rec.punches.length > 0) {
      const metrics = computeDayMetricsFromPunches(rec.punches, shift, isPJ);
      return {
        ...rec,
        badge: op ? op.badge : rec.badge,
        employeeName: op ? op.name : rec.employeeName,
        clockIn: metrics.clockIn,
        clockOut: metrics.clockOut,
        workedHours: metrics.workedHours,
        overtimeHours: metrics.overtimeHours,
        lateMinutes: metrics.lateMinutes,
        lunchMinutes: metrics.lunchMinutes,
        inconsistent: metrics.inconsistent,
      };
    }

    // Caso seja registro manual/Excel sem array de batidas
    const expectedDailyHours = shift ? shift.dailyHours : 8.8;
    const toleranceMinutes = shift ? shift.toleranceMinutes : 10;
    let lateMinutes = isPJ ? 0 : (rec.lateMinutes || 0);
    if (!isPJ && shift?.startTime && rec.clockIn) {
      const diff = timeToMinutes(rec.clockIn) - timeToMinutes(shift.startTime);
      lateMinutes = diff > toleranceMinutes ? diff : 0;
    }
    const extraMin = Math.round(rec.workedHours * 60) - Math.round(expectedDailyHours * 60);
    const overtimeHours = isPJ ? 0 : (extraMin > toleranceMinutes ? Math.round((extraMin / 60) * 100) / 100 : 0);

    return {
      ...rec,
      badge: op ? op.badge : rec.badge,
      employeeName: op ? op.name : rec.employeeName,
      lateMinutes,
      overtimeHours,
    };
  });
}
