import { TimeInterval, TimeLog, WorkOrder } from '../types';

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0);
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  // Handle YYYY-MM-DD safely without timezone shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('pt-BR');
}

export function formatDateTime(isoStr?: string): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeOnly(isoStr?: string): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Calcula milissegundos acumulados em uma lista de intervalos reais de data/hora.
 * Se um intervalo não tiver `end`, usa `nowMs` (tempo real).
 */
export function sumIntervalsMs(intervals: TimeInterval[], nowMs: number = Date.now()): number {
  return intervals.reduce((acc, interval) => {
    const startMs = new Date(interval.start).getTime();
    const endMs = interval.end ? new Date(interval.end).getTime() : nowMs;
    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) return acc;
    return acc + (endMs - startMs);
  }, 0);
}

export function getTimeLogMetrics(log: TimeLog, nowMs: number = Date.now()) {
  const productiveMs = sumIntervalsMs(log.productiveIntervals, nowMs);
  const pauseMs = sumIntervalsMs(log.pauseIntervals, nowMs);
  const startMs = new Date(log.startedAt).getTime();
  const endMs = log.finishedAt ? new Date(log.finishedAt).getTime() : nowMs;
  const elapsedMs = Math.max(productiveMs + pauseMs, isNaN(startMs) ? 0 : Math.max(0, endMs - startMs));
  return {
    productiveMs,
    pauseMs,
    elapsedMs,
  };
}

export function getOperationProductiveMs(
  timeLogs: TimeLog[],
  operationId: string,
  nowMs: number = Date.now()
): number {
  return timeLogs
    .filter((t) => t.operationId === operationId)
    .reduce((sum, log) => sum + getTimeLogMetrics(log, nowMs).productiveMs, 0);
}

export function getOSProductiveMs(
  timeLogs: TimeLog[],
  osId: string,
  nowMs: number = Date.now()
): number {
  return timeLogs
    .filter((t) => t.osId === osId)
    .reduce((sum, log) => sum + getTimeLogMetrics(log, nowMs).productiveMs, 0);
}

export function formatDurationCompact(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h${minutes.toString().padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${minutes}min`;
  }
  return `${seconds}s`;
}

export function formatStopwatch(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}`;
}

export function formatHoursDecimal(hours: number): string {
  const totalMin = Math.round(hours * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h${m.toString().padStart(2, '0')}`;
}

export function formatMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return '0min';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${m.toString().padStart(2, '0')}`;
}

export function getOSProgress(os: WorkOrder): number {
  const allOps = os.parts.flatMap((p) => p.operations);
  if (allOps.length === 0) {
    return os.status === 'Concluída' ? 100 : 0;
  }
  const doneCount = allOps.filter((op) => op.status === 'Concluída').length;
  const inProgressCount = allOps.filter(
    (op) => op.status === 'Em execução' || op.status === 'Pausada'
  ).length;
  const weighted = doneCount + inProgressCount * 0.35;
  return Math.min(100, Math.round((weighted / allOps.length) * 100));
}

export function isOSOverdue(os: WorkOrder): boolean {
  if (os.status === 'Concluída' || os.status === 'Cancelada') return false;
  const today = new Date().toISOString().slice(0, 10);
  return os.dueDate < today;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(';'), ...rows.map((row) => row.map(escapeCell).join(';'))].join(
      '\r\n'
    );
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
