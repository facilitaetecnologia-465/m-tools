import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  AppState,
  Client,
  FinancialEntry,
  GlobalDateFilter,
  InventoryItem,
  InventoryMovement,
  Machine,
  OperationType,
  Operator,
  OSStatus,
  PauseReason,
  Sector,
  Supplier,
  TimeLog,
  TimesheetRecord,
  ToastMessage,
  UserRole,
  WorkOrder,
  WorkShift,
} from '../types';
import { generateId } from '../utils/format';
import { appendProductionOperation, NewProductionOperation, recalculateWorkOrderStatuses } from '../utils/workOrderRouting';
import { loadStateFromIndexedDb, saveStateToIndexedDb } from '../services/localDb';
import { fetchSqliteState, saveSqliteState } from '../services/sqliteApi';
import { recalculateTimesheetWithShifts } from '../utils/timeclockParser';

const STORAGE_KEY = 'mandre_erp_state_v1';
const ROLE_STORAGE_KEY = 'mandre_erp_role_v1';
const ACTIVE_OP_STORAGE_KEY = 'mandre_erp_active_operator_v1';
const ACTIVE_MACHINE_STORAGE_KEY = 'mandre_erp_active_machine_v1';

interface AppContextValue {
  state: AppState;
  sqliteStatus: 'connected' | 'offline' | 'syncing';
  dateFilter: GlobalDateFilter;
  setDateFilter: (filter: GlobalDateFilter) => void;
  matchesDateFilter: (isoDate?: string) => boolean;
  availablePeriods: {
    years: string[];
    monthsByYear: Record<string, string[]>;
    allMonths: string[];
  };
  role: UserRole;
  setRole: (role: UserRole) => void;
  activeOperatorId: string;
  setActiveOperatorId: (id: string) => void;
  activeMachineId: string;
  setActiveMachineId: (id: string) => void;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;
  resetDemoData: () => void;
  clearDataScope: (scope: DataResetScope) => void;
  exportBackupJson: () => void;
  importBackupJson: (jsonText: string) => boolean;
  setDefaultHourlyRate: (rate: number) => void;

  // Work Orders
  createWorkOrder: (os: Omit<WorkOrder, 'id'>) => WorkOrder;
  updateWorkOrder: (os: WorkOrder) => void;
  deleteWorkOrder: (osId: string) => void;
  updateWorkOrderStatus: (osId: string, status: OSStatus) => void;
  getNextOSNumber: () => string;

  addProductionOperation: (osId: string, partId: string, input: NewProductionOperation) => { ok: boolean; message: string; operationId?: string };

  // Production Time Tracking
  startOperation: (osId: string, partId: string, operationId: string, operatorId: string, machineId?: string) => { ok: boolean; message: string; log?: TimeLog };
  pauseOperation: (logId: string, reason?: string) => { ok: boolean; message: string };
  resumeOperation: (logId: string) => { ok: boolean; message: string };
  finishOperation: (logId: string, notes?: string) => { ok: boolean; message: string };
  finishPart: (osId: string, partId: string) => { ok: boolean; message: string };
  addManualTimeLog: (input: ManualTimeLogInput) => { ok: boolean; message: string; log?: TimeLog };
  deleteTimeLog: (logId: string) => void;
  getActiveLogForOperation: (operationId: string) => TimeLog | undefined;

  // Financial
  addFinancialEntry: (entry: Omit<FinancialEntry, 'id'>) => void;
  updateFinancialEntry: (entry: FinancialEntry) => void;
  deleteFinancialEntry: (id: string) => void;

  // RH / Timesheet & Turnos
  importTimesheetRecords: (records: Omit<TimesheetRecord, 'id'>[]) => void;
  importTimeclockBatch: (
    records: Omit<TimesheetRecord, 'id'>[],
    newOperators?: Omit<Operator, 'id'>[],
    updateModifiedDays?: boolean
  ) => { inserted: number; updated: number; ignored: number };
  toggleIgnoredTimeclockId: (timeclockId: string) => void;
  saveTimesheetRecord: (record: Omit<TimesheetRecord, 'id'> & { id?: string }) => void;
  deleteTimesheetRecord: (id: string) => void;
  clearTimesheetRecords: () => void;
  clearHrData: () => void;
  recalculateTimesheetsWithShifts: () => void;
  saveWorkShift: (shift: Omit<WorkShift, 'id'> & { id?: string }) => void;
  deleteWorkShift: (id: string) => void;

  // Estoque / Inventory
  saveInventoryItem: (item: Omit<InventoryItem, 'id'> & { id?: string }) => void;
  deleteInventoryItem: (id: string) => void;
  registerInventoryMovement: (
    movement: Omit<InventoryMovement, 'id'>,
    options?: { createFinancialEntry?: boolean }
  ) => void;

  // Cadastros CRUD
  saveClient: (client: Omit<Client, 'id'> & { id?: string }) => void;
  deleteClient: (id: string) => void;
  saveOperator: (operator: Omit<Operator, 'id'> & { id?: string }) => void;
  deleteOperator: (id: string) => void;
  saveMachine: (machine: Omit<Machine, 'id'> & { id?: string }) => void;
  deleteMachine: (id: string) => void;
  saveOperationType: (opType: Omit<OperationType, 'id'> & { id?: string }) => void;
  deleteOperationType: (id: string) => void;
  savePauseReason: (reason: Omit<PauseReason, 'id'> & { id?: string }) => void;
  deletePauseReason: (id: string) => void;
  saveSupplier: (supplier: Omit<Supplier, 'id'> & { id?: string }) => void;
  deleteSupplier: (id: string) => void;
  saveSector: (sector: Omit<Sector, 'id'> & { id?: string }) => void;
  deleteSector: (id: string) => void;
}

export type DataResetScope = 'workOrders' | 'financial' | 'inventory' | 'hr' | 'catalogs' | 'all';

export interface ManualTimeLogInput {
  osId: string;
  partId: string;
  operationId?: string;
  operationTypeId?: string;
  operatorId: string;
  machineId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  pauseMinutes?: number;
  markOperationDone?: boolean;
  notes?: string;
}

const AppContext = createContext<AppContextValue | null>(null);

function createEmptyAppState(): AppState {
  return {
    clients: [],
    operators: [],
    workShifts: [],
    machines: [],
    operationTypes: [],
    pauseReasons: [],
    suppliers: [],
    sectors: [],
    workOrders: [],
    timeLogs: [],
    financialEntries: [],
    timesheetRecords: [],
    ignoredTimeclockIds: [],
    inventoryItems: [],
    inventoryMovements: [],
    defaultHourlyRate: 88,
  };
}

function loadInitialState(): AppState {
  const empty = createEmptyAppState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.workOrders) && Array.isArray(parsed.clients)) {
        return {
          ...empty,
          ...parsed,
          operators: Array.isArray(parsed.operators) ? parsed.operators : [],
          timesheetRecords: Array.isArray(parsed.timesheetRecords) ? parsed.timesheetRecords : [],
          workShifts: Array.isArray(parsed.workShifts) ? parsed.workShifts : [],
          ignoredTimeclockIds: Array.isArray(parsed.ignoredTimeclockIds) ? parsed.ignoredTimeclockIds : [],
          inventoryItems: Array.isArray(parsed.inventoryItems) ? parsed.inventoryItems : [],
          inventoryMovements: Array.isArray(parsed.inventoryMovements) ? parsed.inventoryMovements : [],
          pauseReasons: Array.isArray(parsed.pauseReasons) ? parsed.pauseReasons : [],
          suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
          sectors: Array.isArray(parsed.sectors) ? parsed.sectors : [],
        };
      }
    }
  } catch (err) {
    console.warn('Erro ao ler LocalStorage, iniciando estado vazio:', err);
  }
  return empty;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [sqliteStatus, setSqliteStatus] = useState<'connected' | 'offline' | 'syncing'>('syncing');
  const [dateFilter, setDateFilter] = useState<GlobalDateFilter>({ mode: 'all' });
  const hydratedFromSqliteRef = useRef(false);
  const skipNextSqliteSaveRef = useRef(false);
  const [role, setRoleState] = useState<UserRole>(() => {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY);
    return saved === 'operator' ? 'operator' : 'admin';
  });
  const [activeOperatorId, setActiveOperatorIdState] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_OP_STORAGE_KEY) || '';
  });
  const [activeMachineId, setActiveMachineIdState] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_MACHINE_STORAGE_KEY) || '';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrapStorage() {
      const remote = await fetchSqliteState(role);
      if (cancelled) return;

      if (remote.reachable) {
        if (remote.initialized && remote.state) {
          skipNextSqliteSaveRef.current = true;
          setState({
            ...createEmptyAppState(),
            ...remote.state,
            workShifts: Array.isArray(remote.state?.workShifts) ? remote.state.workShifts : [],
            ignoredTimeclockIds: Array.isArray(remote.state?.ignoredTimeclockIds)
              ? remote.state.ignoredTimeclockIds
              : [],
          });
          hydratedFromSqliteRef.current = true;
          setSqliteStatus('connected');
        } else {
          hydratedFromSqliteRef.current = true;
          setSqliteStatus('connected');
        }
        return;
      }

      hydratedFromSqliteRef.current = true;
      setSqliteStatus('offline');
      if (!localStorage.getItem(STORAGE_KEY)) {
        const dbState = await loadStateFromIndexedDb();
        if (!cancelled && dbState && Array.isArray(dbState.workOrders)) {
          setState((prev) => ({
            ...prev,
            ...dbState,
            workShifts:
              Array.isArray(dbState.workShifts) && dbState.workShifts.length > 0
                ? dbState.workShifts
                : prev.workShifts,
          }));
        }
      }
    }

    bootstrapStorage();
    return () => {
      cancelled = true;
    };
  }, [role]);

  useEffect(() => {
    saveStateToIndexedDb(state);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('LocalStorage atingiu limite; dados preservados no IndexedDB/SQLite:', err);
    }

    if (!hydratedFromSqliteRef.current) return;
    if (skipNextSqliteSaveRef.current) {
      skipNextSqliteSaveRef.current = false;
      return;
    }

    const timer = setTimeout(() => {
      saveSqliteState(state, role).then((ok) => {
        setSqliteStatus(ok ? 'connected' : 'offline');
      });
    }, 350);

    return () => clearTimeout(timer);
  }, [state, role]);

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
  }, []);

  const setActiveOperatorId = useCallback((id: string) => {
    setActiveOperatorIdState(id);
    localStorage.setItem(ACTIVE_OP_STORAGE_KEY, id);
  }, []);

  const setActiveMachineId = useCallback((id: string) => {
    setActiveMachineIdState(id);
    if (id) {
      localStorage.setItem(ACTIVE_MACHINE_STORAGE_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_MACHINE_STORAGE_KEY);
    }
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resetDemoData = useCallback(() => {
    addToast({
      type: 'info',
      title: 'Ação desabilitada em produção',
      description: 'O carregamento de dados demonstrativos foi removido para proteger os dados reais.',
    });
  }, [addToast]);

  const clearDataScope = useCallback((scope: DataResetScope) => {
    setState((prev) => {
      const next = { ...prev };
      if (scope === 'workOrders' || scope === 'all') {
        next.workOrders = [];
        next.timeLogs = [];
      }
      if (scope === 'financial' || scope === 'all') next.financialEntries = [];
      if (scope === 'inventory' || scope === 'all') {
        next.inventoryItems = [];
        next.inventoryMovements = [];
      }
      if (scope === 'hr' || scope === 'all') {
        next.operators = [];
        next.workShifts = [];
        next.timesheetRecords = [];
        next.ignoredTimeclockIds = [];
      }
      if (scope === 'catalogs' || scope === 'all') {
        next.clients = [];
        next.machines = [];
        next.operationTypes = [];
        next.pauseReasons = [];
        next.suppliers = [];
        next.sectors = [];
      }
      return next;
    });
    addToast({ type: 'success', title: 'Dados removidos', description: 'A limpeza foi salva no banco Neon.' });
  }, [addToast]);

  const exportBackupJson = useCallback(() => {
    const payload = {
      app: 'M.André Tools — Ferramentaria ERP',
      exportedAt: new Date().toISOString(),
      version: 1,
      data: state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-mandre-tools-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast({
      type: 'success',
      title: 'Backup exportado com sucesso',
      description: 'Arquivo .json salvo no seu computador.',
    });
  }, [state, addToast]);

  const importBackupJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText);
        const data = (parsed?.data || parsed) as Partial<AppState>;
        if (!data || !Array.isArray(data.workOrders) || !Array.isArray(data.clients)) {
          addToast({
            type: 'error',
            title: 'Arquivo de backup inválido',
            description: 'Selecione um arquivo .json exportado pelo M.André Tools.',
          });
          return false;
        }
        const empty = createEmptyAppState();
        setState({
          ...empty,
          ...data,
          inventoryItems: Array.isArray(data.inventoryItems)
            ? data.inventoryItems
            : [],
          inventoryMovements: Array.isArray(data.inventoryMovements)
            ? data.inventoryMovements
            : [],
        });
        addToast({
          type: 'success',
          title: 'Backup restaurado com sucesso',
          description: `${data.workOrders.length} OSs e todos os cadastros foram carregados.`,
        });
        return true;
      } catch {
        addToast({ type: 'error', title: 'Erro ao ler o arquivo JSON de backup' });
        return false;
      }
    },
    [addToast]
  );

  const setDefaultHourlyRate = useCallback((rate: number) => {
    setState((prev) => ({ ...prev, defaultHourlyRate: Math.max(0, rate) }));
  }, []);

  const getNextOSNumber = useCallback(() => {
    const maxNum = state.workOrders.reduce((max, os) => {
      const m = os.number.match(/(\d+)/);
      const n = m ? parseInt(m[1], 10) : 0;
      return Math.max(max, n);
    }, 0);
    return `OS-${String(maxNum + 1).padStart(4, '0')}`;
  }, [state.workOrders]);

  const createWorkOrder = useCallback(
    (osInput: Omit<WorkOrder, 'id'>): WorkOrder => {
      const created: WorkOrder = recalculateWorkOrderStatuses({
        ...osInput,
        id: generateId('os'),
      });
      setState((prev) => ({
        ...prev,
        workOrders: [created, ...prev.workOrders],
      }));
      addToast({
        type: 'success',
        title: `${created.number} criada com sucesso`,
        description: `${created.toolName} (${created.parts.length} peça${created.parts.length === 1 ? '' : 's'}).`,
      });
      return created;
    },
    [addToast]
  );

  const updateWorkOrder = useCallback(
    (updated: WorkOrder) => {
      const normalized = recalculateWorkOrderStatuses(updated);
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((o) => (o.id === normalized.id ? normalized : o)),
      }));
      addToast({
        type: 'success',
        title: `${normalized.number} atualizada`,
        description: 'As alterações da ordem de serviço foram salvas.',
      });
    },
    [addToast]
  );

  const deleteWorkOrder = useCallback(
    (osId: string) => {
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.filter((o) => o.id !== osId),
        timeLogs: prev.timeLogs.filter((t) => t.osId !== osId),
      }));
      addToast({ type: 'info', title: 'Ordem de serviço excluída' });
    },
    [addToast]
  );

  const updateWorkOrderStatus = useCallback(
    (osId: string, status: OSStatus) => {
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((o) => (o.id === osId ? { ...o, status } : o)),
      }));
      addToast({ type: 'success', title: `Status atualizado para "${status}"` });
    },
    [addToast]
  );

  const getActiveLogForOperation = useCallback(
    (operationId: string) => {
      return state.timeLogs.find(
        (t) => t.operationId === operationId && (t.status === 'Em execução' || t.status === 'Pausada')
      );
    },
    [state.timeLogs]
  );

  const addProductionOperation = useCallback((osId: string, partId: string, input: NewProductionOperation) => {
    try {
      const id = generateId('op');
      const result = appendProductionOperation(state, osId, partId, input, id, new Date().toISOString());
      setState(prev => {
        // Recalcula sobre o estado mais recente para preservar outras etapas já inseridas.
        try {
          const latest = appendProductionOperation(prev, osId, partId, input, id, result.operation.createdAt!);
          return { ...prev, workOrders: prev.workOrders.map(o => o.id === osId ? latest.updated : o) };
        } catch { return prev; }
      });
      addToast({ type: 'success', title: 'Etapa adicionada ao roteiro da OS', description: 'A máquina e o colaborador foram registrados. O cronômetro começa ao iniciar a operação.' });
      return { ok: true, message: 'Etapa cadastrada.', operationId: id };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : 'Não foi possível cadastrar a etapa.' };
    }
  }, [state, addToast]);

  const startOperation = useCallback(
    (osId: string, partId: string, operationId: string, operatorId: string, machineId?: string) => {
      const existingActive = state.timeLogs.find(
        (t) => t.operationId === operationId && (t.status === 'Em execução' || t.status === 'Pausada')
      );
      if (existingActive) {
        return {
          ok: false,
          message: 'Esta operação já possui um apontamento em andamento.',
        };
      }

      const targetOs = state.workOrders.find((o) => o.id === osId);
      const targetPart = targetOs?.parts.find((p) => p.id === partId);
      const targetOp = targetPart?.operations.find((op) => op.id === operationId);
      if (!targetOs || !targetPart || !targetOp) {
        return { ok: false, message: 'Operação não encontrada.' };
      }

      if (targetOs.status === 'Cancelada' || targetOs.status === 'Concluída' || targetOp.status === 'Concluída') {
        return { ok: false, message: 'Esta OS ou operação está encerrada. Reabra pela administração.' };
      }
      const selectedMachineId = machineId || targetOp.machineId;
      const selectedMachine = state.machines.find(m => m.id === selectedMachineId);
      if (!selectedMachine || selectedMachine.status === 'Manutenção' || selectedMachine.status === 'Inativa') return { ok: false, message: 'Selecione uma máquina disponível para iniciar.' };
      if (!state.operators.some(o => o.id === operatorId && o.status === 'Ativo')) return { ok: false, message: 'Selecione um colaborador ativo.' };

      const nowIso = new Date().toISOString();
      const newLog: TimeLog = {
        id: generateId('tl'),
        osId,
        partId,
        operationId,
        operatorId,
        machineId: selectedMachineId,
        status: 'Em execução',
        startedAt: nowIso,
        productiveIntervals: [{ start: nowIso }],
        pauseIntervals: [],
      };

      setState((prev) => ({
        ...prev,
        timeLogs: [newLog, ...prev.timeLogs],
        workOrders: prev.workOrders.map((os) => {
          if (os.id !== osId) return os;
          const updated: WorkOrder = {
            ...os,
            parts: os.parts.map((part) => {
              if (part.id !== partId) return part;
              return {
                ...part,
                operations: part.operations.map((op) =>
                  op.id === operationId ? { ...op, machineId: selectedMachineId, operatorId, status: 'Em execução' } : op
                ),
              };
            }),
          };
          return recalculateWorkOrderStatuses(updated);
        }),
      }));

      addToast({
        type: 'success',
        title: 'Operação iniciada',
        description: `Cronômetro iniciado às ${new Date(nowIso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`,
      });
      return { ok: true, message: 'Operação iniciada.', log: newLog };
    },
    [state.timeLogs, state.workOrders, state.machines, state.operators, addToast]
  );

  const pauseOperation = useCallback(
    (logId: string, reason?: string) => {
      const target = state.timeLogs.find((t) => t.id === logId);
      if (!target || target.status !== 'Em execução') {
        return { ok: false, message: 'Não há execução ativa para pausar.' };
      }
      const nowIso = new Date().toISOString();
      const cleanReason = reason?.trim() || undefined;

      setState((prev) => ({
        ...prev,
        timeLogs: prev.timeLogs.map((log) => {
          if (log.id !== logId) return log;
          const updatedProd = log.productiveIntervals.map((iv, idx) =>
            idx === log.productiveIntervals.length - 1 && !iv.end ? { ...iv, end: nowIso } : iv
          );
          return {
            ...log,
            status: 'Pausada',
            productiveIntervals: updatedProd,
            pauseIntervals: [...log.pauseIntervals, { start: nowIso, reason: cleanReason }],
          };
        }),
        workOrders: prev.workOrders.map((os) => {
          if (os.id !== target.osId) return os;
          return {
            ...os,
            parts: os.parts.map((part) => {
              if (part.id !== target.partId) return part;
              return {
                ...part,
                operations: part.operations.map((op) =>
                  op.id === target.operationId ? { ...op, status: 'Pausada' } : op
                ),
              };
            }),
          };
        }),
      }));

      addToast({
        type: 'warning',
        title: 'Operação pausada',
        description: cleanReason
          ? `Motivo registrado: ${cleanReason}`
          : 'A contagem produtiva foi interrompida.',
      });
      return { ok: true, message: 'Operação pausada.' };
    },
    [state.timeLogs, addToast]
  );

  const resumeOperation = useCallback(
    (logId: string) => {
      const target = state.timeLogs.find((t) => t.id === logId);
      if (!target || target.status !== 'Pausada') {
        return { ok: false, message: 'Operação não está pausada.' };
      }
      const nowIso = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        timeLogs: prev.timeLogs.map((log) => {
          if (log.id !== logId) return log;
          const updatedPauses = log.pauseIntervals.map((iv, idx) =>
            idx === log.pauseIntervals.length - 1 && !iv.end ? { ...iv, end: nowIso } : iv
          );
          return {
            ...log,
            status: 'Em execução',
            pauseIntervals: updatedPauses,
            productiveIntervals: [...log.productiveIntervals, { start: nowIso }],
          };
        }),
        workOrders: prev.workOrders.map((os) => {
          if (os.id !== target.osId) return os;
          const updated: WorkOrder = {
            ...os,
            parts: os.parts.map((part) => {
              if (part.id !== target.partId) return part;
              return {
                ...part,
                operations: part.operations.map((op) =>
                  op.id === target.operationId ? { ...op, status: 'Em execução' } : op
                ),
              };
            }),
          };
          return recalculateWorkOrderStatuses(updated);
        }),
      }));

      addToast({
        type: 'success',
        title: 'Operação retomada',
        description: 'Novo intervalo produtivo iniciado, preservando o tempo anterior.',
      });
      return { ok: true, message: 'Operação retomada.' };
    },
    [state.timeLogs, addToast]
  );

  const finishOperation = useCallback(
    (logId: string, notes?: string) => {
      const target = state.timeLogs.find((t) => t.id === logId);
      if (!target || target.status === 'Finalizada') {
        return { ok: false, message: 'Operação já finalizada ou não encontrada.' };
      }
      const nowIso = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        timeLogs: prev.timeLogs.map((log) => {
          if (log.id !== logId) return log;
          const updatedProd = log.productiveIntervals.map((iv) => (!iv.end ? { ...iv, end: nowIso } : iv));
          const updatedPauses = log.pauseIntervals.map((iv) => (!iv.end ? { ...iv, end: nowIso } : iv));
          return {
            ...log,
            status: 'Finalizada',
            finishedAt: nowIso,
            productiveIntervals: updatedProd,
            pauseIntervals: updatedPauses,
            notes: notes?.trim() || log.notes,
          };
        }),
        workOrders: prev.workOrders.map((os) => {
          if (os.id !== target.osId) return os;
          const updated: WorkOrder = {
            ...os,
            parts: os.parts.map((part) => {
              if (part.id !== target.partId) return part;
              return {
                ...part,
                operations: part.operations.map((op) =>
                  op.id === target.operationId ? { ...op, status: 'Concluída' } : op
                ),
              };
            }),
          };
          return recalculateWorkOrderStatuses(updated);
        }),
      }));

      addToast({
        type: 'success',
        title: 'Operação finalizada com sucesso',
        description: 'O apontamento foi registrado e o progresso da OS foi atualizado.',
      });
      return { ok: true, message: 'Operação finalizada.' };
    },
    [state.timeLogs, addToast]
  );

  const finishPart = useCallback((osId: string, partId: string) => {
    const order = state.workOrders.find((item) => item.id === osId);
    const target = order?.parts.find((item) => item.id === partId);
    if (!target) return { ok: false, message: 'Peça não encontrada.' };
    if (target.status === 'Concluída') return { ok: false, message: 'Peça já concluída.' };
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      timeLogs: prev.timeLogs.map((log) => {
        if (log.osId !== osId || log.partId !== partId || log.status === 'Finalizada') return log;
        return {
          ...log,
          status: 'Finalizada',
          finishedAt: nowIso,
          productiveIntervals: (log.productiveIntervals || []).map((interval) =>
            interval.end ? interval : { ...interval, end: nowIso }
          ),
        };
      }),
      workOrders: prev.workOrders.map((os) => os.id !== osId ? os : recalculateWorkOrderStatuses({
        ...os,
        parts: os.parts.map((part) => part.id !== partId ? part : { ...part, status: 'Concluída', operations: part.operations.map((op) => ({ ...op, status: 'Concluída' })) }),
      })),
    }));
    addToast({ type: 'success', title: 'Peça finalizada', description: `${target.code} foi marcada como concluída.` });
    return { ok: true, message: 'Peça finalizada.' };
  }, [state.workOrders, addToast]);

  const addManualTimeLog = useCallback(
    (input: ManualTimeLogInput): { ok: boolean; message: string; log?: TimeLog } => {
      const order = state.workOrders.find((o) => o.id === input.osId);
      if (!order) return { ok: false, message: 'Ordem de Serviço não encontrada.' };
      const part = order.parts.find((p) => p.id === input.partId);
      if (!part) return { ok: false, message: 'Peça não encontrada.' };
      if (!input.operatorId) return { ok: false, message: 'Selecione o operador.' };
      if (!input.machineId) return { ok: false, message: 'Selecione a máquina.' };
      if (!input.date || !input.startTime || !input.endTime) {
        return { ok: false, message: 'Informe data, hora de início e hora de fim.' };
      }

      const startDateObj = new Date(`${input.date}T${input.startTime}:00`);
      const endDateObj = new Date(`${input.date}T${input.endTime}:00`);
      if (Number.isNaN(startDateObj.getTime()) || Number.isNaN(endDateObj.getTime())) {
        return { ok: false, message: 'Data ou horário inválido.' };
      }
      const totalMs = endDateObj.getTime() - startDateObj.getTime();
      if (totalMs <= 0) {
        return { ok: false, message: 'A hora de fim deve ser maior que a hora de início.' };
      }

      const pauseMin = Math.max(0, Math.round(Number(input.pauseMinutes) || 0));
      const pauseMs = pauseMin * 60000;
      if (pauseMs >= totalMs) {
        return { ok: false, message: 'O tempo de pausa não pode ser maior ou igual à duração total.' };
      }

      const startIso = startDateObj.toISOString();
      const endIso = endDateObj.toISOString();

      let productiveIntervals: TimeLog['productiveIntervals'];
      let pauseIntervals: TimeLog['pauseIntervals'] = [];

      if (pauseMs > 0) {
        const midStartMs = startDateObj.getTime() + Math.floor((totalMs - pauseMs) / 2);
        const midEndMs = midStartMs + pauseMs;
        const midStartIso = new Date(midStartMs).toISOString();
        const midEndIso = new Date(midEndMs).toISOString();
        productiveIntervals = [
          { start: startIso, end: midStartIso },
          { start: midEndIso, end: endIso },
        ];
        pauseIntervals = [
          { start: midStartIso, end: midEndIso, reason: 'Intervalo / Almoço (manual)' },
        ];
      } else {
        productiveIntervals = [{ start: startIso, end: endIso }];
      }

      const useNewOp = !input.operationId || input.operationId === '__new__';
      let targetOperationId = input.operationId || '';
      const newOpId = useNewOp ? generateId('op') : '';

      if (useNewOp) {
        if (!input.operationTypeId) {
          return { ok: false, message: 'Selecione uma operação existente ou o tipo da nova operação.' };
        }
        targetOperationId = newOpId;
      }

      const log: TimeLog = {
        id: generateId('log'),
        osId: input.osId,
        partId: input.partId,
        operationId: targetOperationId,
        operatorId: input.operatorId,
        machineId: input.machineId,
        status: 'Finalizada',
        productiveIntervals,
        pauseIntervals,
        startedAt: startIso,
        finishedAt: endIso,
        notes: input.notes?.trim() ? `[Manual] ${input.notes.trim()}` : '[Manual]',
      };

      const productiveMinutes = Math.max(1, Math.round((totalMs - pauseMs) / 60000));

      setState((prev) => ({
        ...prev,
        timeLogs: [log, ...prev.timeLogs],
        workOrders: prev.workOrders.map((os) => {
          if (os.id !== input.osId) return os;
          let updatedOs: WorkOrder = os;
          if (useNewOp && input.operationTypeId) {
            updatedOs = {
              ...updatedOs,
              parts: updatedOs.parts.map((p) => {
                if (p.id !== input.partId) return p;
                const nextSeq = Math.max(0, ...p.operations.map((o) => o.sequence)) + 1;
                return {
                  ...p,
                  operations: [
                    ...p.operations,
                    {
                      id: newOpId,
                      operationTypeId: input.operationTypeId!,
                      machineId: input.machineId,
                      operatorId: input.operatorId,
                      sequence: nextSeq,
                      estimatedMinutes: productiveMinutes,
                      status: input.markOperationDone ? 'Concluída' : 'Em execução',
                      notes: input.notes?.trim() || undefined,
                      createdAt: startIso,
                      source: 'planning',
                    },
                  ],
                };
              }),
            };
          }
          updatedOs = {
            ...updatedOs,
            parts: updatedOs.parts.map((p) => {
              if (p.id !== input.partId) return p;
              return {
                ...p,
                operations: p.operations.map((op) => {
                  if (op.id !== targetOperationId) return op;
                  const nextStatus = input.markOperationDone
                    ? 'Concluída'
                    : op.status === 'Pendente'
                    ? 'Em execução'
                    : op.status;
                  return { ...op, status: nextStatus };
                }),
              };
            }),
          };
          return recalculateWorkOrderStatuses(updatedOs);
        }),
      }));

      addToast({
        type: 'success',
        title: 'Apontamento manual registrado',
        description: `${order.number} • ${input.startTime}–${input.endTime} salvo com sucesso.`,
      });
      return { ok: true, message: 'Apontamento manual registrado.', log };
    },
    [state.workOrders, addToast]
  );

  const deleteTimeLog = useCallback(
    (logId: string) => {
      setState((prev) => ({
        ...prev,
        timeLogs: prev.timeLogs.filter((l) => l.id !== logId),
      }));
      addToast({ type: 'info', title: 'Apontamento removido' });
    },
    [addToast]
  );

  // Financial
  const addFinancialEntry = useCallback(
    (entry: Omit<FinancialEntry, 'id'>) => {
      setState((prev) => ({
        ...prev,
        financialEntries: [{ ...entry, id: generateId('fin') }, ...prev.financialEntries],
      }));
      addToast({ type: 'success', title: 'Lançamento financeiro cadastrado' });
    },
    [addToast]
  );

  const updateFinancialEntry = useCallback(
    (entry: FinancialEntry) => {
      setState((prev) => ({
        ...prev,
        financialEntries: prev.financialEntries.map((f) => (f.id === entry.id ? entry : f)),
      }));
      addToast({ type: 'success', title: 'Lançamento financeiro atualizado' });
    },
    [addToast]
  );

  const deleteFinancialEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        financialEntries: prev.financialEntries.filter((f) => f.id !== id),
      }));
      addToast({ type: 'info', title: 'Lançamento removido' });
    },
    [addToast]
  );

  // RH
  const importTimesheetRecords = useCallback(
    (records: Omit<TimesheetRecord, 'id'>[]) => {
      const withIds: TimesheetRecord[] = records.map((r) => ({
        ...r,
        id: generateId('ts'),
      }));
      setState((prev) => ({
        ...prev,
        timesheetRecords: [...withIds, ...prev.timesheetRecords],
      }));
      addToast({
        type: 'success',
        title: 'Planilha de ponto importada',
        description: `${withIds.length} registros adicionados ao espelho de ponto.`,
      });
    },
    [addToast]
  );

  const saveTimesheetRecord = useCallback(
    (record: Omit<TimesheetRecord, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (record.id) {
          return {
            ...prev,
            timesheetRecords: prev.timesheetRecords.map((r) =>
              r.id === record.id ? (record as TimesheetRecord) : r
            ),
          };
        }
        return {
          ...prev,
          timesheetRecords: [{ ...record, id: generateId('ts') }, ...prev.timesheetRecords],
        };
      });
      addToast({
        type: 'success',
        title: record.id ? 'Registro de ponto atualizado' : 'Registro de ponto lançado',
      });
    },
    [addToast]
  );

  const deleteTimesheetRecord = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        timesheetRecords: prev.timesheetRecords.filter((r) => r.id !== id),
      }));
      addToast({ type: 'info', title: 'Registro de ponto removido' });
    },
    [addToast]
  );

  const importTimeclockBatch = useCallback(
    (
      records: Omit<TimesheetRecord, 'id'>[],
      newOperators: Omit<Operator, 'id'>[] = [],
      updateModifiedDays = true
    ) => {
      // Calcula resumo incremental (Novos vs. Atualizados vs. Idênticos Ignorados)
      const isSameRecord = (
        existing: TimesheetRecord,
        incoming: Omit<TimesheetRecord, 'id'>
      ): boolean => {
        const exPunches = (existing.punches || []).join(',');
        const inPunches = (incoming.punches || []).join(',');
        if (exPunches && inPunches) {
          return exPunches === inPunches;
        }
        return (
          existing.clockIn === incoming.clockIn &&
          existing.clockOut === incoming.clockOut &&
          Math.abs(existing.workedHours - incoming.workedHours) < 0.01
        );
      };

      let inserted = 0;
      let updated = 0;
      let ignored = 0;

      setState((prev) => {
        const addedOps: Operator[] = newOperators.map((op) => ({
          ...op,
          id: generateId('op'),
        }));
        const nextOperators = [...prev.operators, ...addedOps];

        const existingMap = new Map<string, TimesheetRecord>();
        for (const r of prev.timesheetRecords) {
          existingMap.set(`${r.badge}|${r.date}`, r);
        }

        const updatedMap = new Map<string, TimesheetRecord>(existingMap);

        for (const inc of records) {
          const key = `${inc.badge}|${inc.date}`;
          const existing = existingMap.get(key);
          if (!existing) {
            updatedMap.set(key, { ...inc, id: generateId('ts') });
            inserted++;
          } else if (isSameRecord(existing, inc)) {
            ignored++;
          } else if (updateModifiedDays) {
            updatedMap.set(key, { ...inc, id: existing.id });
            updated++;
          } else {
            ignored++;
          }
        }

        const nextTimesheets = Array.from(updatedMap.values()).sort((a, b) =>
          b.date.localeCompare(a.date)
        );

        return {
          ...prev,
          operators: nextOperators,
          timesheetRecords: nextTimesheets,
        };
      });

      addToast({
        type: 'success',
        title: 'Importação incremental concluída',
        description: `${inserted} novo(s), ${updated} atualizado(s) e ${ignored} registro(s) idêntico(s) ignorado(s).`,
      });

      return { inserted, updated, ignored };
    },
    [addToast]
  );

  const toggleIgnoredTimeclockId = useCallback(
    (timeclockId: string) => {
      const clean = timeclockId.trim();
      if (!clean) return;
      setState((prev) => {
        const current = prev.ignoredTimeclockIds || [];
        const exists = current.includes(clean);
        return {
          ...prev,
          ignoredTimeclockIds: exists
            ? current.filter((x) => x !== clean)
            : [...current, clean],
        };
      });
    },
    []
  );

  const clearTimesheetRecords = useCallback(() => {
    setState((prev) => ({ ...prev, timesheetRecords: [] }));
    addToast({ type: 'info', title: 'Espelho de ponto limpo' });
  }, [addToast]);

  const clearHrData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      operators: [],
      workShifts: [],
      timesheetRecords: [],
      ignoredTimeclockIds: [],
    }));
    addToast({
      type: 'success',
      title: 'Dados de RH limpos',
      description: 'Colaboradores, turnos e registros de ponto foram removidos. Agora você pode importar os dados reais.',
    });
  }, [addToast]);

  const recalculateTimesheetsWithShifts = useCallback(() => {
    setState((prev) => ({
      ...prev,
      timesheetRecords: recalculateTimesheetWithShifts(
        prev.timesheetRecords,
        prev.operators,
        prev.workShifts
      ),
    }));
    addToast({
      type: 'success',
      title: 'Espelho recalculado com os turnos',
      description: 'Atrasos, horas extras e vínculos de colaboradores atualizados.',
    });
  }, [addToast]);

  const saveWorkShift = useCallback(
    (shift: Omit<WorkShift, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (shift.id) {
          return {
            ...prev,
            workShifts: prev.workShifts.map((s) =>
              s.id === shift.id ? (shift as WorkShift) : s
            ),
          };
        }
        return {
          ...prev,
          workShifts: [...prev.workShifts, { ...shift, id: generateId('shift') }],
        };
      });
      addToast({
        type: 'success',
        title: shift.id ? 'Turno atualizado' : 'Novo turno cadastrado',
      });
    },
    [addToast]
  );

  const deleteWorkShift = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        workShifts: prev.workShifts.filter((s) => s.id !== id),
      }));
      addToast({ type: 'info', title: 'Turno removido' });
    },
    [addToast]
  );

  // Estoque
  const saveInventoryItem = useCallback(
    (item: Omit<InventoryItem, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (item.id) {
          return {
            ...prev,
            inventoryItems: prev.inventoryItems.map((i) =>
              i.id === item.id ? (item as InventoryItem) : i
            ),
          };
        }
        return {
          ...prev,
          inventoryItems: [{ ...item, id: generateId('inv') }, ...prev.inventoryItems],
        };
      });
      addToast({
        type: 'success',
        title: item.id ? 'Item de estoque atualizado' : 'Item cadastrado no estoque',
      });
    },
    [addToast]
  );

  const deleteInventoryItem = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        inventoryItems: prev.inventoryItems.filter((i) => i.id !== id),
        inventoryMovements: prev.inventoryMovements.filter((m) => m.itemId !== id),
      }));
      addToast({ type: 'info', title: 'Item removido do estoque' });
    },
    [addToast]
  );

  const registerInventoryMovement = useCallback(
    (
      movement: Omit<InventoryMovement, 'id'>,
      options?: { createFinancialEntry?: boolean }
    ) => {
      const movWithId: InventoryMovement = { ...movement, id: generateId('mov') };
      setState((prev) => {
        const targetItem = prev.inventoryItems.find((i) => i.id === movement.itemId);
        if (!targetItem) return prev;

        const nextStock =
          movement.type === 'Entrada'
            ? targetItem.currentStock + movement.quantity
            : movement.type === 'Saída'
            ? Math.max(0, targetItem.currentStock - movement.quantity)
            : Math.max(0, movement.quantity);

        const nextUnitCost =
          movement.type === 'Entrada' && movement.unitCost > 0
            ? movement.unitCost
            : targetItem.unitCost;

        let nextFinancial = prev.financialEntries;
        if (options?.createFinancialEntry && movement.quantity * nextUnitCost > 0) {
          const finCategory =
            targetItem.category === 'Aços e Metais'
              ? 'Matéria-prima'
              : targetItem.category === 'Ferramentas de Corte'
              ? 'Ferramentas de corte'
              : targetItem.category === 'EPIs e Segurança'
              ? 'EPIs e uniformes'
              : targetItem.category === 'Manutenção e Lubrificantes'
              ? 'Manutenção de máquinas'
              : 'Matéria-prima';

          const finEntry: FinancialEntry = {
            id: generateId('fin'),
            type: 'Saída',
            description: `${movement.type === 'Entrada' ? 'Compra' : 'Consumo'} Estoque: ${
              targetItem.name
            } (${movement.quantity} ${targetItem.unit})`,
            category: finCategory,
            supplierOrClient: targetItem.supplier,
            amount: Number((movement.quantity * nextUnitCost).toFixed(2)),
            date: movement.date,
            dueDate: movement.date,
            paymentMethod: 'Boleto Bancário',
            status: 'Pago',
            osId: movement.osId,
            notes: movement.documentRef ? `Doc: ${movement.documentRef}` : movement.notes,
          };
          nextFinancial = [finEntry, ...prev.financialEntries];
        }

        return {
          ...prev,
          inventoryItems: prev.inventoryItems.map((i) =>
            i.id === targetItem.id
              ? { ...i, currentStock: Number(nextStock.toFixed(2)), unitCost: nextUnitCost }
              : i
          ),
          inventoryMovements: [movWithId, ...prev.inventoryMovements],
          financialEntries: nextFinancial,
        };
      });

      addToast({
        type: 'success',
        title: `${movement.type} registrada no estoque`,
        description: options?.createFinancialEntry
          ? 'Saldo atualizado e lançamento criado no módulo Financeiro.'
          : 'Saldo de estoque atualizado automaticamente.',
      });
    },
    [addToast]
  );

  // Cadastros CRUD
  const saveClient = useCallback(
    (client: Omit<Client, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (client.id) {
          return {
            ...prev,
            clients: prev.clients.map((c) => (c.id === client.id ? (client as Client) : c)),
          };
        }
        return {
          ...prev,
          clients: [{ ...client, id: generateId('cli') }, ...prev.clients],
        };
      });
      addToast({ type: 'success', title: client.id ? 'Cliente atualizado' : 'Cliente cadastrado' });
    },
    [addToast]
  );

  const deleteClient = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, clients: prev.clients.filter((c) => c.id !== id) }));
      addToast({ type: 'info', title: 'Cliente removido' });
    },
    [addToast]
  );

  const saveOperator = useCallback(
    (operator: Omit<Operator, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (operator.id) {
          return {
            ...prev,
            operators: prev.operators.map((o) => (o.id === operator.id ? (operator as Operator) : o)),
          };
        }
        return {
          ...prev,
          operators: [{ ...operator, id: generateId('op') }, ...prev.operators],
        };
      });
      addToast({ type: 'success', title: operator.id ? 'Operador atualizado' : 'Operador cadastrado' });
    },
    [addToast]
  );

  const deleteOperator = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.operators.find((o) => o.id === id);
        const nextIgnored =
          target?.timeclockId && !(prev.ignoredTimeclockIds || []).includes(target.timeclockId)
            ? [...(prev.ignoredTimeclockIds || []), target.timeclockId]
            : prev.ignoredTimeclockIds || [];
        return {
          ...prev,
          operators: prev.operators.filter((o) => o.id !== id),
          ignoredTimeclockIds: nextIgnored,
        };
      });
      addToast({
        type: 'info',
        title: 'Colaborador removido',
        description: 'ID do relógio adicionado à lista de ignorados para não reimportar.',
      });
    },
    [addToast]
  );

  const saveMachine = useCallback(
    (machine: Omit<Machine, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (machine.id) {
          return {
            ...prev,
            machines: prev.machines.map((m) => (m.id === machine.id ? (machine as Machine) : m)),
          };
        }
        return {
          ...prev,
          machines: [{ ...machine, id: generateId('maq') }, ...prev.machines],
        };
      });
      addToast({ type: 'success', title: machine.id ? 'Máquina atualizada' : 'Máquina cadastrada' });
    },
    [addToast]
  );

  const deleteMachine = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, machines: prev.machines.filter((m) => m.id !== id) }));
      addToast({ type: 'info', title: 'Máquina removida' });
    },
    [addToast]
  );

  const saveOperationType = useCallback(
    (opType: Omit<OperationType, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (opType.id) {
          return {
            ...prev,
            operationTypes: prev.operationTypes.map((o) =>
              o.id === opType.id ? (opType as OperationType) : o
            ),
          };
        }
        return {
          ...prev,
          operationTypes: [{ ...opType, id: generateId('opt') }, ...prev.operationTypes],
        };
      });
      addToast({
        type: 'success',
        title: opType.id ? 'Tipo de operação atualizado' : 'Tipo de operação cadastrado',
      });
    },
    [addToast]
  );

  const deleteOperationType = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        operationTypes: prev.operationTypes.filter((o) => o.id !== id),
      }));
      addToast({ type: 'info', title: 'Tipo de operação removido' });
    },
    [addToast]
  );

  const savePauseReason = useCallback(
    (reason: Omit<PauseReason, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (reason.id) {
          return {
            ...prev,
            pauseReasons: prev.pauseReasons.map((r) =>
              r.id === reason.id ? (reason as PauseReason) : r
            ),
          };
        }
        return {
          ...prev,
          pauseReasons: [{ ...reason, id: generateId('pr') }, ...prev.pauseReasons],
        };
      });
      addToast({
        type: 'success',
        title: reason.id ? 'Motivo de parada atualizado' : 'Motivo de parada cadastrado',
      });
    },
    [addToast]
  );

  const deletePauseReason = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        pauseReasons: prev.pauseReasons.filter((r) => r.id !== id),
      }));
      addToast({ type: 'info', title: 'Motivo de parada removido' });
    },
    [addToast]
  );

  const saveSupplier = useCallback(
    (supplier: Omit<Supplier, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (supplier.id) {
          return {
            ...prev,
            suppliers: prev.suppliers.map((s) =>
              s.id === supplier.id ? (supplier as Supplier) : s
            ),
          };
        }
        return {
          ...prev,
          suppliers: [{ ...supplier, id: generateId('sup') }, ...prev.suppliers],
        };
      });
      addToast({
        type: 'success',
        title: supplier.id ? 'Fornecedor atualizado' : 'Fornecedor cadastrado',
      });
    },
    [addToast]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== id),
      }));
      addToast({ type: 'info', title: 'Fornecedor removido' });
    },
    [addToast]
  );

  const saveSector = useCallback(
    (sector: Omit<Sector, 'id'> & { id?: string }) => {
      setState((prev) => {
        if (sector.id) {
          return {
            ...prev,
            sectors: prev.sectors.map((s) => (s.id === sector.id ? (sector as Sector) : s)),
          };
        }
        return {
          ...prev,
          sectors: [{ ...sector, id: generateId('sec') }, ...prev.sectors],
        };
      });
      addToast({
        type: 'success',
        title: sector.id ? 'Setor atualizado' : 'Setor cadastrado',
      });
    },
    [addToast]
  );

  const deleteSector = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        sectors: prev.sectors.filter((s) => s.id !== id),
      }));
      addToast({ type: 'info', title: 'Setor removido' });
    },
    [addToast]
  );

  // Descobre apenas os anos e meses que realmente possuem dados no sistema
  const availablePeriods = useMemo(() => {
    const monthSet = new Set<string>();
    const addDate = (raw?: string) => {
      if (!raw || raw.length < 7) return;
      const ym = raw.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym)) monthSet.add(ym);
    };

    state.workOrders.forEach((o) => addDate(o.openedAt));
    state.timeLogs.forEach((t) => addDate(t.startedAt));
    state.financialEntries.forEach((f) => addDate(f.date));
    state.inventoryMovements.forEach((m) => addDate(m.date));
    state.timesheetRecords.forEach((r) => addDate(r.date));

    const allMonths = Array.from(monthSet).sort().reverse();
    const monthsByYear: Record<string, string[]> = {};
    allMonths.forEach((ym) => {
      const y = ym.slice(0, 4);
      if (!monthsByYear[y]) monthsByYear[y] = [];
      monthsByYear[y].push(ym);
    });
    const years = Object.keys(monthsByYear).sort().reverse();
    return { years, monthsByYear, allMonths };
  }, [
    state.workOrders,
    state.timeLogs,
    state.financialEntries,
    state.inventoryMovements,
    state.timesheetRecords,
  ]);

  const matchesDateFilter = useCallback(
    (isoDate?: string): boolean => {
      if (dateFilter.mode === 'all') return true;
      if (!isoDate) return false;
      const d = isoDate.slice(0, 10);
      if (dateFilter.mode === 'year' && dateFilter.year) {
        return d.startsWith(dateFilter.year);
      }
      if (dateFilter.mode === 'month' && dateFilter.month) {
        return d.startsWith(dateFilter.month);
      }
      if (dateFilter.mode === 'range') {
        if (dateFilter.startDate && d < dateFilter.startDate) return false;
        if (dateFilter.endDate && d > dateFilter.endDate) return false;
        return true;
      }
      return true;
    },
    [dateFilter]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        sqliteStatus,
        dateFilter,
        setDateFilter,
        matchesDateFilter,
        availablePeriods,
        role,
        setRole,
        activeOperatorId,
        setActiveOperatorId,
        activeMachineId,
        setActiveMachineId,
        toasts,
        addToast,
        removeToast,
        resetDemoData,
        clearDataScope,
        exportBackupJson,
        importBackupJson,
        setDefaultHourlyRate,
        createWorkOrder,
        updateWorkOrder,
        deleteWorkOrder,
        updateWorkOrderStatus,
        getNextOSNumber,
        addProductionOperation,
        startOperation,
        pauseOperation,
        resumeOperation,
        finishOperation,
        finishPart,
        addManualTimeLog,
        deleteTimeLog,
        getActiveLogForOperation,
        addFinancialEntry,
        updateFinancialEntry,
        deleteFinancialEntry,
        importTimesheetRecords,
        importTimeclockBatch,
        toggleIgnoredTimeclockId,
        saveTimesheetRecord,
        deleteTimesheetRecord,
        clearTimesheetRecords,
        clearHrData,
        recalculateTimesheetsWithShifts,
        saveWorkShift,
        deleteWorkShift,
        saveInventoryItem,
        deleteInventoryItem,
        registerInventoryMovement,
        saveClient,
        deleteClient,
        saveOperator,
        deleteOperator,
        saveMachine,
        deleteMachine,
        saveOperationType,
        deleteOperationType,
        savePauseReason,
        deletePauseReason,
        saveSupplier,
        deleteSupplier,
        saveSector,
        deleteSector,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}
