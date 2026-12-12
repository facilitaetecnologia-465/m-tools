export type UserRole = 'admin' | 'operator';

export type OSStatus = 'Aberta' | 'Em produção' | 'Pausada' | 'Concluída' | 'Cancelada';
export type OSPriority = 'Baixa' | 'Normal' | 'Alta' | 'Urgente';
export type PartStatus = 'Pendente' | 'Em produção' | 'Concluída';
export type OperationStatus = 'Pendente' | 'Em execução' | 'Pausada' | 'Concluída';

export interface Client {
  id: string;
  name: string;
  document: string; // CNPJ ou CPF
  phone: string;
  email: string;
  notes?: string;
}

export interface WorkShift {
  id: string;
  name: string;
  startTime: string; // HH:mm (ex: 07:00)
  lunchStart?: string; // HH:mm (ex: 12:00)
  lunchEnd?: string; // HH:mm (ex: 13:00)
  endTime: string; // HH:mm (ex: 17:00)
  dailyHours: number; // Carga horária diária esperada (ex: 9 ou 8.8)
  toleranceMinutes: number; // Tolerância CLT em minutos (ex: 10)
  workDays: number[]; // 0=Dom, 1=Seg, ..., 6=Sáb
  color: 'blue' | 'emerald' | 'amber' | 'violet' | 'slate';
  notes?: string;
}

export interface Operator {
  id: string;
  name: string;
  badge: string; // Matrícula
  timeclockId?: string; // EnNo / ID no relógio de ponto (AGL_001.TXT)
  role: string; // Função
  sector?: string; // Setor
  shiftId?: string; // Turno vinculado (WorkShift.id)
  contractType?: 'CLT' | 'PJ' | 'Estágio' | 'Temporário';
  admissionDate?: string; // YYYY-MM-DD
  phone?: string;
  hourlyRate: number; // Custo/hora oficina (para estimativa de custo nas OS)
  salaryHourlyRate?: number; // Valor/hora que o colaborador recebe (R$/h)
  overtimePercentage?: number; // Percentual adicional de hora extra (ex: 50 para 50%)
  imageUrl?: string; // Foto do operador (Data URL otimizada)
  status: 'Ativo' | 'Inativo';
}

export interface Machine {
  id: string;
  code: string;
  name: string;
  type: string;
  sector: string;
  hourlyRate?: number; // Custo operacional da máquina por hora
  imageUrl?: string; // Foto da máquina (Data URL otimizada)
  status: 'Disponível' | 'Em uso' | 'Manutenção' | 'Inativa';
}

export interface OperationType {
  id: string;
  name: string;
  description?: string;
  defaultMinutes?: number;
  machineIds?: string[];
}

export interface PauseReason {
  id: string;
  name: string;
  category: 'Programada' | 'Não Programada';
  color: 'amber' | 'red' | 'blue' | 'slate' | 'emerald';
  active: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  document?: string;
  phone?: string;
  email?: string;
  category: string;
  notes?: string;
}

export interface Sector {
  id: string;
  name: string;
  description?: string;
}

export interface AttachmentMeta {
  id: string; // Chave no IndexedDB
  name: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  kind: 'os-general' | 'part-drawing';
}

export interface TimeInterval {
  start: string; // ISO timestamp
  end?: string; // ISO timestamp (undefined enquanto ativo)
  reason?: string; // Motivo da pausa (quando aplicável)
}

export interface TimeLog {
  id: string;
  osId: string;
  partId: string;
  operationId: string;
  operatorId: string;
  machineId: string;
  status: 'Em execução' | 'Pausada' | 'Finalizada';
  productiveIntervals: TimeInterval[];
  pauseIntervals: TimeInterval[];
  startedAt: string;
  finishedAt?: string;
  notes?: string;
}

export interface Operation {
  id: string;
  operationTypeId: string;
  machineId: string;
  operatorId: string;
  sequence: number;
  estimatedMinutes: number;
  status: OperationStatus;
  notes?: string;
  createdAt?: string;
  createdByOperatorId?: string;
  source?: 'planning' | 'shopfloor';
}

export interface Part {
  id: string;
  code: string;
  name: string;
  description?: string;
  quantity: number;
  estimatedCost?: number; // Custo direto estimado da peça
  costItems?: PartCost[];
  operatorId: string; // Responsável principal da peça
  dueDate: string; // YYYY-MM-DD
  status: PartStatus;
  drawing?: AttachmentMeta;
  operations: Operation[];
}

export type PartCostType = 'Matéria-prima' | 'Terceirização' | 'Mão de obra' | 'Máquina' | 'Outros';
export interface PartCost {
  id: string;
  type: PartCostType;
  amount: number;
  description?: string;
  createdAt: string;
}

export interface WorkOrder {
  id: string;
  number: string; // Ex: OS-0001
  clientId: string;
  toolName: string;
  description: string;
  openedAt: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  priority: OSPriority;
  status: OSStatus;
  responsibleOperatorId?: string;
  estimatedRevenue?: number;
  notes?: string;
  attachments: AttachmentMeta[];
  parts: Part[];
  routingOpen?: boolean; // Roteiro ainda em definição: não concluir a OS automaticamente.
}

export type FinancialCategory =
  // Entradas
  | 'Fabricação de ferramentas'
  | 'Venda de serviços'
  | 'Manutenção de moldes'
  | 'Outras receitas'
  // Saídas — Produção e Oficina
  | 'Matéria-prima'
  | 'Ferramentas de corte'
  | 'Serviços terceirizados'
  | 'Manutenção de máquinas'
  // Saídas — Estrutura e Contas Fixas
  | 'Energia elétrica'
  | 'Água e saneamento'
  | 'Aluguel e condomínio'
  | 'Internet e telefonia'
  | 'Impostos e taxas'
  // Saídas — Frota e Deslocamento
  | 'Veículos e frota'
  | 'Combustível'
  | 'Pedágio e estacionamento'
  // Saídas — Pessoal e Administrativo
  | 'Salários'
  | 'Alimentação'
  | 'EPIs e uniformes'
  | 'Administrativo e escritório'
  | 'Manutenção' // legado compatível
  | 'Outros';

export type FinancialEntryType = 'Entrada' | 'Saída';
export type FinancialStatus = 'Pago' | 'Pendente' | 'Atrasado';

export interface FinancialEntry {
  id: string;
  type: FinancialEntryType;
  description: string;
  category: FinancialCategory;
  supplierOrClient?: string;
  amount: number;
  date: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  paymentMethod: string;
  status: FinancialStatus;
  osId?: string;
  notes?: string;
}

export type InventoryCategory =
  | 'Aços e Metais'
  | 'Ferramentas de Corte'
  | 'Insumos de Usinagem'
  | 'Fixadores e Componentes'
  | 'EPIs e Segurança'
  | 'Manutenção e Lubrificantes'
  | 'Outros';

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: InventoryCategory;
  unit: string; // un, kg, barra, L, cx, m
  currentStock: number;
  criticalStock?: number; // Nível crítico (urgente comprar, ex: 5)
  minStock: number; // Nível de atenção (pedir compra, ex: 10)
  unitCost: number;
  location: string;
  supplier?: string;
  notes?: string;
}

export type InventoryMovementType = 'Entrada' | 'Saída' | 'Ajuste';

export interface InventoryMovement {
  id: string;
  itemId: string;
  type: InventoryMovementType;
  quantity: number;
  unitCost: number;
  date: string; // YYYY-MM-DD
  osId?: string;
  operatorId?: string;
  documentRef?: string; // NF / Requisição
  notes?: string;
}

export interface TimesheetRecord {
  id: string;
  badge: string;
  timeclockId?: string; // EnNo do relógio de ponto
  employeeName: string;
  date: string; // YYYY-MM-DD
  clockIn: string; // HH:mm ou vazio se falta
  clockOut: string; // HH:mm ou vazio se falta
  punches?: string[]; // Todas as batidas do dia ordenadas (HH:mm)
  lunchMinutes?: number; // Duração do intervalo de almoço em minutos
  workedHours: number; // em horas decimais (ex: 8.5)
  overtimeHours: number; // em horas decimais
  lateMinutes?: number; // minutos de atraso na entrada
  absence: boolean; // falta
  inconsistent?: boolean; // número ímpar de batidas / falta de marcação
  notes?: string; // justificativa / observação
  source?: 'demo' | 'excel' | 'txt' | 'manual';
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export interface GlobalDateFilter {
  mode: 'all' | 'year' | 'month' | 'range';
  year?: string; // YYYY
  month?: string; // YYYY-MM
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}

export interface AppState {
  clients: Client[];
  operators: Operator[];
  workShifts: WorkShift[];
  machines: Machine[];
  operationTypes: OperationType[];
  pauseReasons: PauseReason[];
  suppliers: Supplier[];
  sectors: Sector[];
  workOrders: WorkOrder[];
  timeLogs: TimeLog[];
  financialEntries: FinancialEntry[];
  timesheetRecords: TimesheetRecord[];
  ignoredTimeclockIds?: string[]; // IDs do relógio (EnNo) ignorados no RH (ex: Diretoria/Sócio)
  inventoryItems: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  defaultHourlyRate: number;
}
