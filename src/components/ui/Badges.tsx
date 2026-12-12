import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  X,
} from 'lucide-react';
import {
  FinancialStatus,
  Machine,
  OperationStatus,
  OSPriority,
  OSStatus,
  PartStatus,
  ToastMessage,
} from '../../types';

export const OSStatusBadge: React.FC<{ status: OSStatus; overdue?: boolean }> = ({ status, overdue }) => {
  const styles: Record<OSStatus, string> = {
    Aberta: 'bg-sky-50 text-sky-700 border-sky-200',
    'Em produção': 'bg-blue-50 text-blue-700 border-blue-200',
    Pausada: 'bg-amber-50 text-amber-700 border-amber-200',
    Concluída: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Cancelada: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[status]}`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            status === 'Concluída'
              ? 'bg-emerald-500'
              : status === 'Em produção'
              ? 'bg-blue-600 animate-pulse'
              : status === 'Pausada'
              ? 'bg-amber-500'
              : status === 'Aberta'
              ? 'bg-sky-500'
              : 'bg-slate-400'
          }`}
        />
        {status}
      </span>
      {overdue && (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
          Atrasada
        </span>
      )}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: OSPriority }> = ({ priority }) => {
  const styles: Record<OSPriority, string> = {
    Baixa: 'bg-slate-100 text-slate-600 border-slate-200',
    Normal: 'bg-blue-50 text-blue-700 border-blue-200',
    Alta: 'bg-orange-50 text-orange-700 border-orange-200',
    Urgente: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[priority]}`}>
      {priority}
    </span>
  );
};

export const OperationStatusBadge: React.FC<{ status: OperationStatus | PartStatus }> = ({ status }) => {
  const map: Record<string, string> = {
    Pendente: 'bg-slate-100 text-slate-700 border-slate-200',
    'Em produção': 'bg-blue-50 text-blue-700 border-blue-200',
    'Em execução': 'bg-blue-600 text-white border-blue-600',
    Pausada: 'bg-amber-100 text-amber-800 border-amber-300',
    Concluída: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${map[status] || map.Pendente}`}>
      {status}
    </span>
  );
};

export const FinancialStatusBadge: React.FC<{ status: FinancialStatus }> = ({ status }) => {
  const map: Record<FinancialStatus, string> = {
    Pago: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Pendente: 'bg-amber-50 text-amber-700 border-amber-200',
    Atrasado: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${map[status]}`}>
      {status}
    </span>
  );
};

export const MachineStatusBadge: React.FC<{ status: Machine['status'] }> = ({ status }) => {
  const map: Record<Machine['status'], string> = {
    Disponível: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Em uso': 'bg-blue-50 text-blue-700 border-blue-200',
    Manutenção: 'bg-amber-50 text-amber-700 border-amber-200',
    Inativa: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${map[status]}`}>
      {status}
    </span>
  );
};

export const ProgressBar: React.FC<{ value: number; size?: 'sm' | 'md'; showLabel?: boolean }> = ({
  value,
  size = 'sm',
  showLabel = true,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const color =
    clamped === 100
      ? 'bg-emerald-500'
      : clamped >= 50
      ? 'bg-blue-600'
      : clamped > 0
      ? 'bg-sky-500'
      : 'bg-slate-300';

  return (
    <div className="flex items-center gap-2.5 w-full">
      <div className={`flex-1 bg-slate-200/80 rounded-full overflow-hidden ${size === 'md' ? 'h-2.5' : 'h-2'}`}>
        <div
          className={`${color} h-full rounded-full transition-all duration-500`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs font-semibold text-slate-700 font-mono-num min-w-[36px] text-right">
          {clamped}%
        </span>
      )}
    </div>
  );
};

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onRemove: (id: string) => void;
}> = ({ toasts, onRemove }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : t.type === 'error' ? (
            <XCircle className="w-5 h-5 text-red-600 shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-blue-600 shrink-0" />
          );
        const border =
          t.type === 'success'
            ? 'border-l-emerald-500'
            : t.type === 'error'
            ? 'border-l-red-500'
            : t.type === 'warning'
            ? 'border-l-amber-500'
            : 'border-l-blue-500';
        return (
          <div
            key={t.id}
            className={`bg-white border border-slate-200 border-l-4 ${border} rounded-xl shadow-lg p-3.5 flex items-start gap-3 transition-all`}
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900">{t.title}</p>
              {t.description && <p className="text-xs text-slate-600 mt-0.5">{t.description}</p>}
            </div>
            <button
              onClick={() => onRemove(t.id)}
              className="text-slate-400 hover:text-slate-600 p-0.5 rounded-lg"
              aria-label="Fechar notificação"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
