import React, { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Upload,
  FileText,
  Save,
  Layers,
  Wrench,
  Eye,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AttachmentMeta,
  Operation,
  OSPriority,
  OSStatus,
  Part,
} from '../../types';
import { localCalendarDate } from '../../utils/calendarDate';
import { formatFileSize, generateId } from '../../utils/format';
import {
  createTechnicalBlueprintSvgBlob,
  MAX_ATTACHMENT_SIZE_BYTES,
  saveAttachmentBlob,
} from '../../services/attachmentDb';
import { DrawingViewerModal } from '../../components/drawings/DrawingViewerModal';

const ACCEPTED_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];

export const WorkOrderFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { state, createWorkOrder, updateWorkOrder, getNextOSNumber, addToast } = useApp();

  const editingOs = id ? state.workOrders.find((o) => o.id === id) : undefined;
  const today = localCalendarDate();
  const defaultDue = localCalendarDate(new Date(Date.now() + 10 * 86400000));

  const [number, setNumber] = useState(editingOs?.number || getNextOSNumber());
  const [clientId, setClientId] = useState(editingOs?.clientId || state.clients[0]?.id || '');
  const [toolName, setToolName] = useState(editingOs?.toolName || '');
  const [description, setDescription] = useState(editingOs?.description || '');
  const [openedAt, setOpenedAt] = useState(editingOs?.openedAt || today);
  const [dueDate, setDueDate] = useState(editingOs?.dueDate || defaultDue);
  const [priority, setPriority] = useState<OSPriority>(editingOs?.priority || 'Normal');
  const [routingOpen, setRoutingOpen] = useState(editingOs?.routingOpen ?? !editingOs);
  const [status, setStatus] = useState<OSStatus>(editingOs?.status || 'Aberta');
  const [responsibleOperatorId, setResponsibleOperatorId] = useState(
    editingOs?.responsibleOperatorId || ''
  );
  const [estimatedRevenue, setEstimatedRevenue] = useState<string>(
    editingOs?.estimatedRevenue ? String(editingOs.estimatedRevenue) : ''
  );
  const [notes, setNotes] = useState(editingOs?.notes || '');
  const [attachments, setAttachments] = useState<AttachmentMeta[]>(editingOs?.attachments || []);
  const [parts, setParts] = useState<Part[]>(
    editingOs?.parts || [
      {
        id: generateId('part'),
        code: 'PC-01',
        name: '',
        description: '',
        quantity: 1,
        estimatedCost: 0,
        operatorId: '',
        dueDate: defaultDue,
        status: 'Pendente',
        operations: [],
      },
    ]
  );

  const [previewAttachment, setPreviewAttachment] = useState<AttachmentMeta | null>(null);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(Boolean(editingOs));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const partRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const handleUploadFile = async (
    file: File,
    kind: 'os-general' | 'part-drawing'
  ): Promise<AttachmentMeta | null> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowedExt = ['pdf', 'png', 'jpg', 'jpeg', 'svg'];
    if (!ACCEPTED_MIME.includes(file.type) && !allowedExt.includes(ext)) {
      addToast({
        type: 'error',
        title: 'Formato não suportado',
        description: 'Envie arquivos PDF, PNG, JPG ou JPEG.',
      });
      return null;
    }
    if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      addToast({
        type: 'error',
        title: 'Arquivo muito grande',
        description: 'O limite demonstrativo por arquivo é de 15 MB.',
      });
      return null;
    }
    try {
      const attId = generateId('att');
      const mimeType = file.type || (ext === 'pdf' ? 'application/pdf' : `image/${ext}`);
      await saveAttachmentBlob(attId, file, file.name, mimeType);
      const meta: AttachmentMeta = {
        id: attId,
        name: file.name,
        mimeType,
        size: file.size,
        uploadedAt: new Date().toISOString(),
        kind,
      };
      addToast({ type: 'success', title: `Arquivo "${file.name}" anexado` });
      return meta;
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Erro ao salvar anexo',
        description: err instanceof Error ? err.message : 'Falha no IndexedDB.',
      });
      return null;
    }
  };

  const handleGeneralAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) {
      const meta = await handleUploadFile(file, 'os-general');
      if (meta) setAttachments((prev) => [...prev, meta]);
    }
    e.target.value = '';
  };

  const handlePartDrawing = async (partId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const meta = await handleUploadFile(file, 'part-drawing');
    if (meta) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').trim();
      // Padrão esperado: "000043674 - escariador.pdf".
      // Usamos apenas o primeiro hífen para permitir nomes que também contenham hífens.
      const separator = baseName.indexOf('-');
      const drawingCode = (separator >= 0 ? baseName.slice(0, separator) : baseName).trim();
      const drawingName = separator >= 0 ? baseName.slice(separator + 1).trim() : '';
      setParts((prev) => prev.map((p) => (p.id === partId ? {
        ...p,
        code: drawingCode || p.code,
        name: drawingName || p.name,
        drawing: meta,
      } : p)));
    }
    e.target.value = '';
  };

  const handleAttachDemoBlueprint = async (part: Part) => {
    try {
      const attId = generateId('att');
      const fileName = `DES-${number}-${part.code || 'PC'}.svg`;
      const blob = createTechnicalBlueprintSvgBlob({
        osNumber: number,
        partCode: part.code || 'PC-01',
        partName: part.name || 'Componente Usinado',
        material: 'AÇO H13 / SAE 1045',
        dimensions: '320 x 240 x 65 mm',
        tolerance: '±0,02 mm',
        roughness: 'Ra 0,8',
        variant: 'cavity',
      });
      await saveAttachmentBlob(attId, blob, fileName, 'image/svg+xml');
      const meta: AttachmentMeta = {
        id: attId,
        name: fileName,
        mimeType: 'image/svg+xml',
        size: blob.size,
        uploadedAt: new Date().toISOString(),
        kind: 'part-drawing',
      };
      setParts((prev) => prev.map((p) => (p.id === part.id ? { ...p, drawing: meta } : p)));
      addToast({ type: 'success', title: `Desenho técnico "${fileName}" anexado` });
    } catch {
      addToast({ type: 'error', title: 'Falha ao gerar desenho demonstrativo' });
    }
  };

  const addPart = () => {
    const nextIdx = parts.length + 1;
    const newId = generateId('part');
    setParts((prev) => [
      ...prev,
      {
        id: newId,
        code: `PC-${String(nextIdx).padStart(2, '0')}`,
        name: '',
        description: '',
        quantity: 1,
        estimatedCost: 0,
        operatorId: responsibleOperatorId || '',
        dueDate: dueDate || defaultDue,
        status: 'Pendente',
        operations: [],
      },
    ]);
    window.setTimeout(() => partRefs.current[newId]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const removePart = (partId: string) => {
    setParts((prev) => prev.filter((p) => p.id !== partId));
  };

  const updatePartField = <K extends keyof Part>(partId: string, field: K, value: Part[K]) => {
    setParts((prev) => prev.map((p) => (p.id === partId ? { ...p, [field]: value } : p)));
  };

  const addOperation = (partId: string) => {
    setParts((prev) =>
      prev.map((p) => {
        if (p.id !== partId) return p;
        const nextSeq = Math.max(0, ...p.operations.map(op => op.sequence)) + 1;
        const newOp: Operation = {
          id: generateId('op'),
          operationTypeId: '',
          machineId: '',
          operatorId: p.operatorId || '',
          sequence: nextSeq,
          estimatedMinutes: 0,
          source: 'planning',
          status: 'Pendente',
          notes: '',
        };
        return { ...p, operations: [...p.operations, newOp] };
      })
    );
  };

  const removeOperation = (partId: string, opId: string) => {
    setParts((prev) =>
      prev.map((p) => {
        if (p.id !== partId) return p;
        const remaining = p.operations
          .filter((op) => op.id !== opId)
          .map((op, i) => ({ ...op, sequence: i + 1 }));
        return { ...p, operations: remaining };
      })
    );
  };

  const updateOperationField = <K extends keyof Operation>(
    partId: string,
    opId: string,
    field: K,
    value: Operation[K]
  ) => {
    setParts((prev) =>
      prev.map((p) => {
        if (p.id !== partId) return p;
        return {
          ...p,
          operations: p.operations.map((op) =>
            op.id === opId ? { ...op, [field]: value } : op
          ),
        };
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!clientId) {
      setErrorMsg('Selecione um cliente para a Ordem de Serviço.');
      return;
    }
    if (!toolName.trim()) {
      setErrorMsg('Informe o nome da ferramenta ou projeto.');
      return;
    }
    if (parts.length === 0) {
      setErrorMsg('Adicione pelo menos uma peça à Ordem de Serviço.');
      return;
    }
    const invalidPart = parts.find((p) => !p.name.trim());
    if (invalidPart) {
      setErrorMsg(`Informe o nome da peça ${invalidPart.code || '(sem código)'}.`);
      return;
    }

    if (parts.some(p => p.operations.some(op => !op.operationTypeId))) {
      setErrorMsg('Selecione o tipo das operações adicionadas ou remova a etapa para definir depois.');
      return;
    }

    const payload = {
      number: number.trim() || getNextOSNumber(),
      clientId,
      toolName: toolName.trim(),
      description: description.trim(),
      openedAt,
      dueDate,
      priority,
      status,
      routingOpen,
      responsibleOperatorId,
      estimatedRevenue: estimatedRevenue ? Number(estimatedRevenue) : undefined,
      notes: notes.trim() || undefined,
      attachments,
      parts,
    };

    if (editingOs) {
      updateWorkOrder({ ...payload, id: editingOs.id });
      navigate(`/admin/ordens-servico/${editingOs.id}`);
    } else {
      const created = createWorkOrder(payload);
      navigate(`/admin/ordens-servico/${created.id}`);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {editingOs ? `Editar ${editingOs.number}` : 'Nova Ordem de Serviço'}
            </h1>
            <p className="text-sm text-slate-500">
              Abra a OS com as peças e desenhos; o roteiro pode ser completado durante a produção.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/admin/ordens-servico')}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            <Save className="w-4 h-4" />
            {editingOs ? 'Salvar Alterações' : 'Salvar Ordem de Serviço'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* Section 1: General Data (Rápido e Enxuto) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
              1
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Dados Principais da OS</h2>
              <p className="text-xs text-slate-500">
                Preenchimento rápido: cliente, ferramenta, prazo e prioridade
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-lg bg-blue-50 border border-blue-200 font-mono-num font-extrabold text-blue-900 text-sm">
            {number}
          </span>
        </div>

        {/* Essenciais — apenas 4 campos na primeira linha */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Cliente *</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              required
            >
              <option value="">Selecione um cliente</option>
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Ferramenta / Projeto *
            </label>
            <input
              type="text"
              value={toolName}
              onChange={(e) => setToolName(e.target.value)}
              placeholder="Ex.: Molde de Injeção — Tampa 4 Cav."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              required
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Prazo Entrega *</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              required
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Prioridade</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as OSPriority)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="Baixa">Baixa</option>
              <option value="Normal">Normal</option>
              <option value="Alta">Alta</option>
              <option value="Urgente">Urgente</option>
            </select>
          </div>
        </div>

        {/* Botão para expandir detalhes opcionais */}
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-900 pt-1"
        >
          {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          {showAdvanced
            ? 'Ocultar campos opcionais'
            : 'Mais informações opcionais (descrição, valor previsto, anexos gerais...)'}
        </button>

        {showAdvanced && (
          <div className="pt-3 border-t border-slate-100 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Número da OS</label>
                <input
                  type="text"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono-num font-bold text-blue-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Data Abertura</label>
                <input
                  type="date"
                  value={openedAt}
                  onChange={(e) => setOpenedAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Operador Líder
                </label>
                <select
                  value={responsibleOperatorId}
                  onChange={(e) => setResponsibleOperatorId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  <option value="">Definir depois</option>
                  {state.operators
                    .filter((o) => o.status === 'Ativo')
                    .map((op) => (
                      <option key={op.id} value={op.id}>
                        {op.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OSStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  <option value="Aberta">Aberta</option>
                  <option value="Em produção">Em produção</option>
                  <option value="Pausada">Pausada</option>
                  <option value="Concluída">Concluída</option>
                  <option value="Cancelada">Cancelada</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Receita Prevista (R$)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={estimatedRevenue}
                  onChange={(e) => setEstimatedRevenue(e.target.value)}
                  placeholder="12500.00"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Descrição do Serviço
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Escopo técnico, material, tolerâncias..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Observações</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observações para a ferramentaria..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            {/* General Attachments */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <span className="text-xs font-bold text-slate-700">
                    Anexos Gerais da OS (PDF, PNG, JPG)
                  </span>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <Info className="w-3.5 h-3.5 text-blue-500" />
                    Armazenamento local via IndexedDB (até 15 MB por arquivo).
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Anexar Arquivo Geral
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.svg"
                    multiple
                    onChange={handleGeneralAttachment}
                    className="hidden"
                  />
                </label>
              </div>

              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs"
                    >
                      <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                      <span className="font-semibold text-blue-900 max-w-[180px] truncate">
                        {att.name}
                      </span>
                      <span className="text-blue-600">({formatFileSize(att.size)})</span>
                      <button
                        type="button"
                        onClick={() => setPreviewAttachment(att)}
                        className="p-1 rounded hover:bg-blue-200/70 text-blue-800"
                        title="Visualizar"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                        className="p-1 rounded hover:bg-red-100 text-red-600"
                        title="Remover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Parts & Operations */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
              2
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Peças e Roteiro de Operações ({parts.length})
              </h2>
              <p className="text-xs text-slate-500">
                Cadastre as peças agora. Operações, máquinas e colaboradores podem ser definidos depois.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={addPart}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0b192c] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Adicionar Peça
          </button>
        </div>

        <label className="flex gap-3 p-4 rounded-xl border border-blue-200 bg-blue-50 text-sm text-blue-950">
          <input type="checkbox" checked={routingOpen} onChange={e => setRoutingOpen(e.target.checked)} className="mt-1" />
          <span><strong>Roteiro em definição</strong><span className="block text-xs text-blue-800 mt-1">O operador pode acrescentar etapas durante o trabalho. A OS não será concluída automaticamente enquanto esta opção estiver marcada.</span></span>
        </label>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {parts.map((part, index) => {
            const colors = ['border-blue-200 bg-blue-50', 'border-violet-200 bg-violet-50', 'border-emerald-200 bg-emerald-50', 'border-amber-200 bg-amber-50'];
            return <button key={`summary-${part.id}`} type="button" onClick={() => partRefs.current[part.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className={`text-left rounded-xl border p-3 ${colors[index % colors.length]} hover:shadow-sm transition`}><span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Peça {index + 1}</span><strong className="block text-sm text-slate-900 truncate mt-1">{part.code || 'Sem código'}</strong><span className="block text-xs text-slate-600 truncate mt-0.5">{part.name || 'Preencha o nome'}</span><span className="block text-[10px] text-slate-500 mt-1">{part.operations.length} operação(ões) · {part.drawing ? 'Desenho anexado' : 'Sem desenho'}</span></button>;
          })}
        </div>

        {parts.map((part, pIdx) => (
          <div
            key={part.id}
            ref={(element) => { partRefs.current[part.id] = element; }}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
          >
            {/* Part Header */}
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-blue-700" />
                <span className="text-sm font-bold text-slate-900">
                  Peça #{pIdx + 1} {part.name ? `— ${part.name}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {part.drawing ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                    <FileText className="w-3.5 h-3.5" />
                    <span className="max-w-[140px] truncate font-semibold">{part.drawing.name}</span>
                    <button
                      type="button"
                      onClick={() => setPreviewAttachment(part.drawing!)}
                      className="p-0.5 hover:bg-emerald-200 rounded"
                      title="Visualizar desenho"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePartField(part.id, 'drawing', undefined)}
                      className="p-0.5 hover:bg-red-100 text-red-600 rounded"
                      title="Remover desenho"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Anexar Desenho Técnico
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.svg"
                        onChange={(e) => handlePartDrawing(part.id, e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleAttachDemoBlueprint(part)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                      title="Gera e anexa um desenho técnico industrial demonstrativo"
                    >
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                      Usar Desenho Demo
                    </button>
                  </div>
                )}

                {parts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePart(part.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    title="Remover peça"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button type="submit" className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"><Save className="w-3.5 h-3.5" />Salvar peça</button>
              </div>
            </div>

            {/* Part Fields */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Código</label>
                  <input
                    type="text"
                    value={part.code}
                    onChange={(e) => updatePartField(part.id, 'code', e.target.value)}
                    placeholder="PC-01"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nome da Peça *
                  </label>
                  <input
                    type="text"
                    value={part.name}
                    onChange={(e) => updatePartField(part.id, 'name', e.target.value)}
                    placeholder="Ex.: Base do Molde / Pino Guia / Cavidade"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Qtd</label>
                  <input
                    type="number"
                    min="1"
                    value={part.quantity}
                    onChange={(e) =>
                      updatePartField(part.id, 'quantity', Math.max(1, Number(e.target.value)))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Custo da peça</label>
                  <div className="relative"><span className="absolute left-2.5 top-2 text-[11px] text-slate-400">R$</span><input type="number" min="0" step="0.01" value={part.estimatedCost ?? 0} onChange={(e) => updatePartField(part.id, 'estimatedCost', Number(e.target.value) || 0)} className="w-full pl-8 pr-2 py-2 rounded-xl border border-slate-200 text-sm font-mono-num" placeholder="0,00" /></div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Responsável
                  </label>
                  <select
                    value={part.operatorId}
                    onChange={(e) => updatePartField(part.id, 'operatorId', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    <option value="">Definir depois</option>
                    {state.operators
                      .filter((o) => o.status === 'Ativo')
                      .map((op) => (
                        <option key={op.id} value={op.id}>
                          {op.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Prazo</label>
                  <input
                    type="date"
                    value={part.dueDate}
                    onChange={(e) => updatePartField(part.id, 'dueDate', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-6">
                  <input
                    type="text"
                    value={part.description || ''}
                    onChange={(e) => updatePartField(part.id, 'description', e.target.value)}
                    placeholder="Descrição técnica da peça (material, tratamento térmico, observações)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700"
                  />
                </div>
              </div>

              {/* Operations Table */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-blue-600" />
                    Operações da Peça ({part.operations.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => addOperation(part.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nova Operação
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {part.operations.length === 0 && <p className="p-4 text-xs text-slate-500">Sem roteiro definido. O colaborador poderá escolher a operação e a máquina ao trabalhar nesta peça.</p>}
                  {part.operations.map((op) => (
                    <div
                      key={op.id}
                      className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end"
                    >
                      <div className="lg:col-span-1">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Seq</label>
                        <input
                          type="number"
                          min="1"
                          value={op.sequence}
                          onChange={(e) =>
                            updateOperationField(
                              part.id,
                              op.id,
                              'sequence',
                              Math.max(1, Number(e.target.value))
                            )
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-mono-num text-center"
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          Tipo de Operação
                        </label>
                        <select
                          value={op.operationTypeId}
                          onChange={(e) =>
                            updateOperationField(part.id, op.id, 'operationTypeId', e.target.value)
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          <option value="">Selecionar operação</option>
                          {state.operationTypes.map((ot) => (
                            <option key={ot.id} value={ot.id}>
                              {ot.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="lg:col-span-3">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          Máquina
                        </label>
                        <select
                          value={op.machineId}
                          onChange={(e) =>
                            updateOperationField(part.id, op.id, 'machineId', e.target.value)
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          <option value="">Definir na execução</option>
                          {state.machines.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.code} — {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="lg:col-span-3">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          Operador Atribuído
                        </label>
                        <select
                          value={op.operatorId}
                          onChange={(e) =>
                            updateOperationField(part.id, op.id, 'operatorId', e.target.value)
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          <option value="">Definir depois</option>
                          {state.operators
                            .filter((o) => o.status === 'Ativo')
                            .map((oper) => (
                              <option key={oper.id} value={oper.id}>
                                {oper.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          Tempo Est. (min)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="5"
                          value={op.estimatedMinutes}
                          onChange={(e) =>
                            updateOperationField(
                              part.id,
                              op.id,
                              'estimatedMinutes',
                              Math.max(0, Number(e.target.value))
                            )
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-mono-num"
                        />
                      </div>

                      <div className="lg:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeOperation(part.id, op.id)}

                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30"
                          title="Remover operação"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <DrawingViewerModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </form>
  );
};
