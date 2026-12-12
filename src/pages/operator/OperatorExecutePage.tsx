import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  FileText,
  Cpu,
  Layers,
  AlertCircle,
  Printer,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatDateTime,
  formatDurationCompact,
  formatMinutes,
  formatStopwatch,
  formatTimeOnly,
  getTimeLogMetrics,
} from '../../utils/format';
import { AddProductionOperationModal } from '../../components/operator/AddProductionOperationModal';
import { OperatorFlowModal } from '../../components/operator/OperatorFlowModal';
import { nextPendingOperation } from '../../utils/operatorView';
import { OperationStatusBadge } from '../../components/ui/Badges';
import { DrawingViewerModal } from '../../components/drawings/DrawingViewerModal';
import { OSPrintModal } from '../../components/print/OSPrintModal';
import { Modal } from '../../components/ui/Modal';

export const OperatorExecutePage: React.FC = () => {
  const { osId, partId, opId } = useParams<{ osId: string; partId: string; opId: string }>();
  const navigate = useNavigate();
  const {
    state,
    activeOperatorId,
    activeMachineId,
    setActiveMachineId,
    startOperation,
    pauseOperation,
    resumeOperation,
    finishOperation,
    addToast,
  } = useApp();

  const [showFlow, setShowFlow] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showMachine, setShowMachine] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [executionMachineId, setExecutionMachineId] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [showDrawing, setShowDrawing] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [customPauseReason, setCustomPauseReason] = useState('');
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finishNotes, setFinishNotes] = useState('');

  const activePauseReasons = state.pauseReasons.filter((r) => r.active);

  const os = state.workOrders.find((o) => o.id === osId);
  const part = os?.parts.find((p) => p.id === partId);
  const operation = part?.operations.find((op) => op.id === opId);

  const opLogs = state.timeLogs.filter((t) => t.operationId === opId);
  const activeLog = opLogs.find((t) => t.status === 'Em execução' || t.status === 'Pausada');
  const lastFinishedLog = opLogs.find((t) => t.status === 'Finalizada');
  const displayLog = activeLog || lastFinishedLog;

  useEffect(() => {
    if (!activeLog) return;
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [activeLog]);

  useEffect(() => {
    setExecutionMachineId(operation?.machineId || activeMachineId || '');
  }, [operation?.id, operation?.machineId, activeMachineId]);

  useEffect(() => {
    setNowMs(Date.now()); setFinishNotes(''); setCustomPauseReason('');
    setShowPauseModal(false); setShowFinishModal(false); setShowFlow(false); setShowInfo(false); setShowInstructions(false); setShowMachine(false); setShowAdd(false);
  }, [opId]);

  if (!os || !part || !operation) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-slate-400 mx-auto" />
        <p className="text-lg font-bold text-slate-900">Operação não encontrada</p>
        <button
          onClick={() => navigate('/colaborador')}
          className="px-5 py-3 rounded-xl bg-blue-600 text-white font-bold text-sm"
        >
          Voltar para Minhas Operações
        </button>
      </div>
    );
  }

  const opType = state.operationTypes.find((t) => t.id === operation.operationTypeId);
  const drawing = part.drawing || null;

  const metrics = displayLog
    ? getTimeLogMetrics(displayLog, nowMs)
    : { productiveMs: 0, pauseMs: 0, elapsedMs: 0 };

  const isRunning = activeLog?.status === 'Em execução';
  const isPaused = activeLog?.status === 'Pausada';
  const isFinished = operation.status === 'Concluída' && !activeLog;

  // Verifica se finalizar esta operação vai fechar a OS inteira
  const allOtherOpsDone = !os.routingOpen && os.parts.every(p => p.operations.length > 0) && os.parts
    .flatMap((p) => p.operations)
    .filter((o) => o.id !== operation.id)
    .every((o) => o.status === 'Concluída');

  const handleStart = () => {
    const res = startOperation(os.id, part.id, operation.id, activeOperatorId, executionMachineId);
    if (!res.ok) {
      addToast({ type: 'error', title: 'Ação bloqueada', description: res.message });
    } else { setActiveMachineId(executionMachineId); }
  };

  const handlePauseWithReason = (reason: string) => {
    if (!activeLog) return;
    const res = pauseOperation(activeLog.id, reason);
    if (!res.ok) {
      addToast({ type: 'error', title: 'Erro', description: res.message });
    } else {
      setShowPauseModal(false);
      setCustomPauseReason('');
    }
  };

  const handleResume = () => {
    if (!activeLog) return;
    const res = resumeOperation(activeLog.id);
    if (!res.ok) {
      addToast({ type: 'error', title: 'Erro', description: res.message });
    }
  };

  const confirmFinish = () => {
    if (!activeLog) return;
    const res = finishOperation(activeLog.id, finishNotes);
    if (!res.ok) { addToast({ type: 'error', title: 'Não foi possível concluir', description: res.message }); return; }
    if (res.ok) {
      setShowFinishModal(false);
      setFinishNotes('');
      if (allOtherOpsDone) {
        addToast({
          type: 'success',
          title: `${os.number} fechada automaticamente!`,
          description: 'Todas as peças e operações desta OS foram concluídas.',
        });
      }
    }
  };

  const owner = state.operators.find(o => o.id === activeLog?.operatorId);
  const ownsLog = !activeLog || activeLog.operatorId === activeOperatorId;
  const selectedMachine = state.machines.find(m => m.id === (activeLog?.machineId || executionMachineId));
  const next = nextPendingOperation(part.operations,operation.id);
  const canStart = !activeLog && operation.status === 'Pendente' && os.status !== 'Cancelada' && os.status !== 'Concluída';
  const touch = 'min-h-12 px-4 py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2';
  const navigateToNew = (orderId: string, pieceId: string, operationId: string) => navigate(`/colaborador/executar/${orderId}/${pieceId}/${operationId}`);

  return <div className="max-w-5xl mx-auto space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Link to="/colaborador" className={`${touch} bg-white border border-slate-200 text-slate-700`}><ArrowLeft className="w-4 h-4" />Produção</Link>
      <div className="flex flex-wrap gap-2">
        <button disabled={!drawing} onClick={() => setShowDrawing(true)} className={`${touch} bg-blue-600 text-white disabled:bg-slate-200 disabled:text-slate-500`}><FileText className="w-4 h-4" />{drawing ? <><span className="hidden sm:inline">Ver </span>desenho</> : 'Sem desenho'}</button>
        <button onClick={() => setShowFlow(true)} className={`${touch} bg-white border border-slate-200 text-slate-700`}><Layers className="w-4 h-4" /><span className="hidden sm:inline">Ver </span>fluxo</button>
        <button onClick={() => setShowInfo(true)} className={`${touch} bg-white border border-slate-200 text-slate-700`}>Mais<span className="hidden sm:inline"> opções</span></button>
      </div>
    </div>

    <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      <div className="p-4 sm:p-5 border-b border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-extrabold text-blue-800">{os.number} · {part.code} · Qtd. {part.quantity}</span><OperationStatusBadge status={operation.status} /></div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">{opType?.name || 'Operação'} <span className="text-slate-400 text-sm">· etapa {operation.sequence}</span></h1>
        <p className="text-sm text-slate-600 mt-1">{part.name}</p>
        {operation.notes && <p className="mt-3 p-3 rounded-xl bg-blue-50 text-sm text-blue-950 whitespace-pre-wrap">{operation.notes}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
          <span className="text-sm font-bold text-slate-700 inline-flex items-center gap-2"><Cpu className="w-4 h-4 text-blue-600" />{selectedMachine?.code || 'Máquina não selecionada'}<span className="hidden sm:inline font-normal text-xs text-slate-500">{selectedMachine?.name}</span></span>
          {canStart && <button onClick={() => setShowMachine(true)} className="min-h-11 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-blue-700">{selectedMachine ? 'Trocar máquina' : 'Escolher máquina'}</button>}
        </div>
      </div>
      <div className={`p-5 sm:p-7 text-center ${isPaused ? 'bg-amber-50/60' : isFinished ? 'bg-emerald-50/60' : 'bg-slate-50/60'}`}>
        <p role="status" className={`text-xs font-bold ${isPaused ? 'text-amber-700' : isFinished ? 'text-emerald-700' : 'text-slate-500'}`}>{isRunning ? 'EM PRODUÇÃO' : isPaused ? 'PAUSADA' : isFinished ? 'ETAPA CONCLUÍDA' : 'PRONTO PARA INICIAR'}</p>
        <p className="text-4xl sm:text-6xl font-extrabold font-mono-num tracking-tight my-3 text-slate-900" aria-label="Tempo produtivo">{formatStopwatch(metrics.productiveMs)}</p>
        {metrics.pauseMs > 0 && <p className="text-xs text-amber-700 mb-4">Pausas: {formatDurationCompact(metrics.pauseMs)}</p>}
        {!ownsLog ? <p className="p-3 text-sm text-amber-900 bg-amber-100 rounded-xl">Em uso por {owner?.name || 'outro colaborador'}. Selecione esse colaborador no header para controlar o apontamento.</p> : <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
          {canStart && <button onClick={() => selectedMachine ? handleStart() : setShowMachine(true)} className={`${touch} sm:col-span-2 min-h-16 bg-emerald-600 hover:bg-emerald-700 text-white text-lg`}><Play className="w-5 h-5" />{selectedMachine ? 'Iniciar operação' : 'Selecionar máquina para iniciar'}</button>}
          {isRunning && <button onClick={() => setShowPauseModal(true)} className={`${touch} min-h-16 bg-amber-500 text-slate-950 text-base`}><Pause className="w-5 h-5" />Pausar</button>}
          {isPaused && <button onClick={handleResume} className={`${touch} min-h-16 bg-blue-600 text-white text-base`}><RotateCcw className="w-5 h-5" />Retomar</button>}
          {activeLog && <button onClick={() => setShowFinishModal(true)} className={`${touch} min-h-16 bg-[#0b192c] text-white text-base`}><CheckCircle2 className="w-5 h-5" />Concluir etapa</button>}
          {isFinished && <><Link to={next ? `/colaborador/executar/${os.id}/${part.id}/${next.id}` : `/colaborador/ordens/${os.id}/${part.id}`} className={`${touch} min-h-14 bg-blue-600 text-white`}>{next ? 'Próxima etapa' : 'Voltar à peça'}<ArrowRight className="w-4 h-4" /></Link>{os.status !== 'Concluída' && os.status !== 'Cancelada' && <button onClick={() => setShowAdd(true)} className={`${touch} min-h-14 border border-slate-200 bg-white text-blue-800`}>Nova etapa nesta peça</button>}</>}
          {!canStart && !activeLog && !isFinished && <p className="text-sm text-slate-500 sm:col-span-2">OS encerrada. Consulte o responsável para reabrir.</p>}
        </div>}
      </div>
    </section>
    <button onClick={() => setShowInstructions(true)} className={`${touch} w-full bg-white border border-slate-200 text-slate-700`}>Instruções e informações da peça</button>

    <OperatorFlowModal open={showFlow} onClose={() => setShowFlow(false)} os={os} partId={part.id} operationId={operation.id} />
    <Modal open={showMachine} onClose={() => setShowMachine(false)} title="Escolha a máquina" size="lg"><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{state.machines.filter(m => m.status !== 'Inativa' && m.status !== 'Manutenção').map(m => <button key={m.id} onClick={() => { setExecutionMachineId(m.id); setShowMachine(false); }} aria-pressed={executionMachineId === m.id} className={`min-h-16 p-4 rounded-xl border text-left ${executionMachineId === m.id ? 'bg-blue-50 border-blue-500' : 'border-slate-200'}`}><strong className="text-sm">{m.code}</strong><span className="block text-xs text-slate-500 mt-1">{m.name}</span></button>)}</div></Modal>
    <Modal open={showInstructions} onClose={() => setShowInstructions(false)} title={`Instruções · ${part.code}`} subtitle={os.toolName}><div className="space-y-4 text-sm text-slate-700">{[['Operação',operation.notes],['Peça / características',part.description],['Projeto',os.description],['Observações da OS',os.notes]].map(([label,text]) => text && <section key={label}><h3 className="text-xs font-bold text-slate-500 mb-1">{label}</h3><p className="whitespace-pre-wrap">{text}</p></section>)}{!operation.notes && !part.description && !os.description && !os.notes && <p>Não há instruções adicionais cadastradas.</p>}</div></Modal>
    <Modal open={showInfo} onClose={() => setShowInfo(false)} title="Opções da operação"><div className="space-y-3">
      <p className="text-xs text-slate-500">{os.number} · {os.toolName}{os.routingOpen ? ' · Roteiro em definição' : ''}</p>
      <button onClick={() => { setShowInfo(false); setShowPrint(true); }} className={`${touch} w-full border border-slate-200`}><Printer className="w-4 h-4" />Imprimir esta etapa / PDF</button>
      {os.status !== 'Concluída' && os.status !== 'Cancelada' && <button onClick={() => { setShowInfo(false); setShowAdd(true); }} className={`${touch} w-full border border-slate-200`}>Acrescentar etapa nesta peça</button>}
      <p className="text-xs text-slate-500">Previsto: {operation.estimatedMinutes > 0 ? formatMinutes(operation.estimatedMinutes) : 'Sem estimativa'} · Decorrido: {formatDurationCompact(metrics.elapsedMs)}</p>
      {displayLog && <details className="border rounded-xl p-3 text-xs"><summary className="cursor-pointer font-bold">Ver registros e horários</summary><div className="space-y-2 mt-3"><p>Início: {formatDateTime(displayLog.startedAt)}</p>{displayLog.finishedAt && <p>Fim: {formatDateTime(displayLog.finishedAt)}</p>}{displayLog.productiveIntervals.map((iv,i) => <p key={`p${i}`}>Produção: {formatTimeOnly(iv.start)} → {iv.end ? formatTimeOnly(iv.end) : 'em andamento'}</p>)}{displayLog.pauseIntervals.map((iv,i) => <p key={`s${i}`}>Pausa: {iv.reason || 'Sem motivo'} · {formatTimeOnly(iv.start)} → {iv.end ? formatTimeOnly(iv.end) : 'agora'}</p>)}</div></details>}
    </div></Modal>
    <Modal open={showPauseModal} onClose={() => setShowPauseModal(false)} title="Por que vai pausar?" subtitle="Toque em um motivo para pausar." size="md"><div className="space-y-3"><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{activePauseReasons.map(reason => <button key={reason.id} onClick={() => handlePauseWithReason(reason.name)} className="min-h-14 p-3 text-left text-sm font-bold rounded-xl bg-amber-50 border border-amber-200 text-amber-950 hover:bg-amber-100">{reason.name}</button>)}<button onClick={() => handlePauseWithReason('Pausa operacional')} className="min-h-14 p-3 text-left text-sm font-bold rounded-xl bg-slate-100 border border-slate-200">Pausa operacional</button></div><details className="border-t pt-3 text-xs"><summary className="cursor-pointer font-bold text-slate-500">Informar outro motivo</summary><div className="flex flex-wrap gap-2 mt-2"><input value={customPauseReason} onChange={e => setCustomPauseReason(e.target.value)} aria-label="Outro motivo de pausa" placeholder="Motivo (opcional)" className="flex-1 min-w-0 p-3 border rounded-xl text-sm" /><button onClick={() => handlePauseWithReason(customPauseReason || 'Pausa operacional')} className={`${touch} bg-amber-500`}>Pausar</button></div></details></div></Modal>
    <Modal open={showFinishModal} onClose={() => setShowFinishModal(false)} title="Concluir esta etapa?" subtitle={`${part.code} · ${opType?.name || 'Operação'}`} footer={<><button onClick={() => setShowFinishModal(false)} className={`${touch} border border-slate-200`}>Voltar</button><button onClick={confirmFinish} className={`${touch} bg-emerald-600 text-white`}>Confirmar conclusão</button></>}><div className="space-y-3"><p className="text-sm">Tempo produtivo: <strong>{formatDurationCompact(metrics.productiveMs)}</strong></p>{allOtherOpsDone && <p className="text-xs p-3 rounded-xl bg-emerald-50 text-emerald-900">Esta é a última etapa prevista. A OS também será concluída.</p>}<details><summary className="text-xs font-bold text-slate-500 cursor-pointer">Adicionar observação (opcional)</summary><textarea aria-label="Observação da conclusão" value={finishNotes} onChange={e => setFinishNotes(e.target.value)} rows={2} className="w-full mt-2 border rounded-xl p-3 text-sm" /></details></div></Modal>
    <AddProductionOperationModal compact defaultMachineId={selectedMachine?.id} open={showAdd} osId={os.id} partId={part.id} onClose={() => setShowAdd(false)} onAdded={navigateToNew} />
    <DrawingViewerModal attachment={showDrawing ? drawing : null} title={`${os.number} · ${part.code}`} onClose={() => setShowDrawing(false)} />
    <OSPrintModal initialPartId={part.id} initialOperationId={operation.id} os={showPrint ? os : null} onClose={() => setShowPrint(false)} />
  </div>;
};
