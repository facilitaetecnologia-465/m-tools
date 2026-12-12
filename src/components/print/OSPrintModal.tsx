import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { AttachmentMeta, WorkOrder } from '../../types';
import { useApp } from '../../context/AppContext';
import { renderAttachmentForPrint, RenderedDrawingPage } from '../../services/drawingRenderer';
import { buildProductionDocument, printUnits, productionUnitUrl, ProductionPrintScope, workOrderSheets } from './workOrderPrintLayout';

interface OSPrintModalProps {
  os: WorkOrder | null;
  onClose: () => void;
  initialPartId?: string;
  initialOperationId?: string;
}

export const OSPrintModal: React.FC<OSPrintModalProps> = ({ os, onClose, initialPartId, initialOperationId }) => {
  const { state, addToast } = useApp();
  const [scope, setScope] = useState<ProductionPrintScope>('parts');
  const [selectedParts, setSelectedParts] = useState<string[]>([]);
  const [selectedOperations, setSelectedOperations] = useState<string[]>([]);
  const [includeDrawings, setIncludeDrawings] = useState(true);
  const [drawingsSeparate, setDrawingsSeparate] = useState(true);
  const [includeGeneral, setIncludeGeneral] = useState(false);
  const [drawings, setDrawings] = useState<Record<string, RenderedDrawingPage[]>>({});
  const [drawingErrors, setDrawingErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [qrMap, setQrMap] = useState<Record<string,string>>({});
  const [qrError, setQrError] = useState(false);
  const [page, setPage] = useState(0);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewWidth, setPreviewWidth] = useState(420);
  const printFrameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!os) return;
    setScope(initialOperationId ? 'operations' : 'parts');
    setSelectedParts(os.parts.filter(p => !initialPartId || p.id === initialPartId).map(p => p.id));
    setSelectedOperations(os.parts.filter(p => !initialPartId || p.id === initialPartId).flatMap(p => p.operations.length ? p.operations.filter(op => !initialOperationId || op.id === initialOperationId).map(op => `${p.id}/${op.id}`) : [p.id]));
    setIncludeGeneral(false); setIncludeDrawings(true); setDrawingsSeparate(true); setPage(0);
  }, [os?.id, initialPartId, initialOperationId]);

  useEffect(() => {
    if (!os) return;
    const map = new Map<string,AttachmentMeta>();
    os.parts.forEach(p => { if (p.drawing) map.set(p.drawing.id,p.drawing); });
    os.attachments.forEach(a => map.set(a.id,a));
    let cancelled = false;
    setLoading(true); setDrawings({}); setDrawingErrors([]);
    Promise.all([...map.values()].map(async meta => {
      try {
        const pages = await renderAttachmentForPrint(meta,meta.name);
        return { id:meta.id, pages, failed:pages.length === 0 };
      } catch { return { id:meta.id, pages:[] as RenderedDrawingPage[], failed:true }; }
    })).then(results => {
      if (cancelled) return;
      setDrawings(Object.fromEntries(results.map(r => [r.id,r.pages])));
      setDrawingErrors(results.filter(r => r.failed).map(r => r.id));
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [os]);

  const units = useMemo(() => {
    if (!os) return [];
    const chosen = printUnits(os,scope,scope === 'parts' ? selectedParts : selectedOperations);
    if (includeGeneral) {
      const used = new Set(chosen.map(u => u.part?.drawing?.id));
      os.attachments.filter(a => !used.has(a.id)).forEach(a => chosen.push({ key:`attachment/${a.id}`, operations:[], attachment:a }));
    }
    return chosen;
  }, [os,scope,selectedParts,selectedOperations,includeGeneral]);

  useEffect(() => {
    if (!os) return;
    let cancelled = false;
    setQrMap({}); setQrError(false);
    Promise.all(units.map(async unit => [unit.key, await QRCode.toDataURL(productionUnitUrl(os,unit,window.location.origin,scope), { width:520,margin:4,errorCorrectionLevel:'M',color:{dark:'#000000',light:'#ffffff'} })] as const))
      .then(entries => { if (!cancelled) setQrMap(Object.fromEntries(entries)); })
      .catch(() => { if (!cancelled) setQrError(true); });
    return () => { cancelled = true; };
  }, [os,units,scope]);

  const sheets = useMemo(() => os ? workOrderSheets(os,units,drawings,includeDrawings,drawingsSeparate) : [], [os,units,drawings,includeDrawings,drawingsSeparate]);
  useEffect(() => setPage(0), [sheets]);
  useEffect(() => {
    if (!os || !previewRef.current) return;
    const observer = new ResizeObserver(entries => setPreviewWidth(entries[0].contentRect.width));
    observer.observe(previewRef.current);
    return () => observer.disconnect();
  }, [os?.id]);
  useEffect(() => () => { printFrameRef.current?.remove(); }, []);

  if (!os) return null;
  const safePage = Math.min(page,Math.max(0,sheets.length-1));
  const missingFiles = includeDrawings ? units.map(u => u.attachment || u.part?.drawing).filter((a): a is AttachmentMeta => Boolean(a) && drawingErrors.includes(a!.id)) : [];
  const qrReady = units.length > 0 && units.every(u => Boolean(qrMap[u.key]));
  const busy = printing || (includeDrawings && loading);
  const disabled = busy || !sheets.length || !qrReady || missingFiles.length > 0;
  const toggle = (values: string[], key: string) => values.includes(key) ? values.filter(v => v !== key) : [...values,key];
  const scale = Math.min(1,previewWidth / (210 * 96 / 25.4));
  const previewHtml = sheets[safePage] ? buildProductionDocument(os,[sheets[safePage]],state,qrMap,window.location.origin,safePage,sheets.length) : '';

  const handlePrint = async () => {
    if (disabled) return;
    setPrinting(true);
    printFrameRef.current?.remove();
    const iframe = document.createElement('iframe');
    printFrameRef.current = iframe;
    iframe.title = 'Documento de produção para impressão';
    Object.assign(iframe.style,{ position:'fixed',width:'210mm',height:'297mm',right:'0',bottom:'0',opacity:'0',pointerEvents:'none',border:'0' });
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    if (!doc || !iframe.contentWindow) { setPrinting(false); iframe.remove(); return; }
    doc.open(); doc.write(buildProductionDocument(os,sheets,state,qrMap,window.location.origin)); doc.close();
    try {
      await Promise.all([...doc.images].map(img => img.decode()));
      await doc.fonts.ready;
      iframe.contentWindow.onafterprint = () => { iframe.remove(); setPrinting(false); };
      iframe.contentWindow.focus(); iframe.contentWindow.print();
    } catch {
      iframe.remove(); addToast({type:'error',title:'Não foi possível carregar as imagens para impressão. Tente novamente.'});
    } finally { setPrinting(false); }
  };

  return <Modal open onClose={onClose} title={`Imprimir peças / QR · ${os.number}`} subtitle="Cada peça recebe seu próprio QR Code e abre diretamente a peça correta no tablet." size="xl" footer={<><button onClick={onClose} className="px-4 py-2 border rounded-xl text-sm">Fechar</button><button onClick={handlePrint} disabled={disabled} className="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold disabled:opacity-40 flex items-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}{busy ? 'Preparando...' : `Imprimir / salvar PDF (${sheets.length} folhas)`}</button></>}> 
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-5 space-y-4">
        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1" role="group" aria-label="Organização das folhas">{([['parts','Uma peça por ficha'],['operations','Uma etapa por ficha']] as const).map(([value,label]) => <button key={value} aria-pressed={scope === value} onClick={() => setScope(value)} className={`p-2 text-xs font-bold rounded-lg ${scope === value ? 'bg-[#0b192c] text-white' : 'text-slate-600'}`}>{label}</button>)}</div>
        <p className="text-xs text-slate-500">Selecione só o que será entregue a cada pessoa. Documentos extensos recebem folhas de continuação, com identificação e desenho repetidos.</p>
        <div className="flex gap-3 text-xs"><button onClick={() => { setSelectedParts(os.parts.map(p => p.id)); setSelectedOperations(os.parts.flatMap(p => p.operations.length ? p.operations.map(op => `${p.id}/${op.id}`) : [p.id])); }} className="font-bold text-blue-700">Selecionar tudo</button><button onClick={() => { setSelectedParts([]); setSelectedOperations([]); setIncludeGeneral(false); }} className="text-slate-500">Limpar seleção</button></div>
        <div className="border rounded-xl divide-y max-h-72 overflow-y-auto">{os.parts.map(part => <div key={part.id} className="p-3 space-y-2">
          {scope === 'parts' || !part.operations.length ? <label className="flex gap-2 text-xs items-start"><input type="checkbox" aria-label={`Imprimir peça ${part.code}`} checked={(scope === 'parts' ? selectedParts : selectedOperations).includes(part.id)} onChange={() => scope === 'parts' ? setSelectedParts(v => toggle(v,part.id)) : setSelectedOperations(v => toggle(v,part.id))} /><span><strong>{part.code} · {part.name}</strong><span className="block text-slate-500 mt-1">{part.operations.length} etapas · {part.drawing ? 'Desenho vinculado' : 'Sem desenho vinculado'}</span></span></label> : <><p className="text-xs font-bold">{part.code} · {part.name}</p>{part.operations.slice().sort((a,b) => a.sequence-b.sequence).map(op => <label key={op.id} className="flex gap-2 items-start text-xs pl-2"><input type="checkbox" aria-label={`Imprimir etapa ${part.code} ${op.sequence}`} checked={selectedOperations.includes(`${part.id}/${op.id}`)} onChange={() => setSelectedOperations(v => toggle(v,`${part.id}/${op.id}`))} /><span>{op.sequence}. {state.operationTypes.find(t => t.id === op.operationTypeId)?.name || 'Operação'}<span className="block text-[10px] text-slate-500">{state.operators.find(o => o.id === op.operatorId)?.name || 'Colaborador a definir'}</span></span></label>)}</>}
        </div>)}</div>
        <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={includeDrawings} onChange={e => setIncludeDrawings(e.target.checked)} />Incluir desenho na mesma folha</label>
        {includeDrawings && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={drawingsSeparate} onChange={e => setDrawingsSeparate(e.target.checked)} />Imprimir desenho anexado em folha separada (recomendado)</label>}
        {os.attachments.length > 0 && <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={includeGeneral} onChange={e => setIncludeGeneral(e.target.checked)} /><span>Incluir anexos gerais em folhas identificadas<span className="block text-[10px] text-slate-500 mt-1">Anexos gerais não são usados automaticamente como desenho de outra peça.</span></span></label>}
        {missingFiles.length > 0 && <p role="alert" className="p-3 text-xs rounded-xl bg-amber-50 text-amber-900">Não foi possível carregar: {[...new Set(missingFiles.map(a => a.name))].join(', ')}. Reanexe o arquivo na peça ou desmarque a inclusão de desenhos para imprimir apenas as informações.</p>}
        {qrError && <p role="alert" className="text-xs text-red-700">Falha ao gerar os QR Codes. Reabra esta janela.</p>}
        <p className="text-[11px] text-slate-500">A4 · escala 100% · desative cabeçalhos/rodapés do navegador. Para exportar, escolha “Salvar como PDF” na impressão.</p>
      </div>
      <div className="lg:col-span-7 bg-slate-100 border rounded-xl p-3 space-y-3">
        <div className="flex justify-between items-center gap-2 text-xs"><button disabled={!safePage} onClick={() => setPage(v => v-1)} className="px-2 py-1.5 bg-white rounded-lg border disabled:opacity-30">Anterior</button><strong>Folha {sheets.length ? safePage+1 : 0} de {sheets.length}</strong><button disabled={safePage >= sheets.length-1} onClick={() => setPage(v => v+1)} className="px-2 py-1.5 bg-white rounded-lg border disabled:opacity-30">Próxima</button></div>
        <div ref={previewRef} className="w-full">
          {includeDrawings && loading ? <p className="text-center text-xs py-20 text-slate-500">Preparando os desenhos técnicos...</p> : !sheets.length ? <p className="text-center text-xs py-20 text-slate-500">Selecione uma peça ou etapa para visualizar.</p> : <div className="relative mx-auto bg-white shadow-md" style={{width:210*96/25.4*scale,height:297*96/25.4*scale}}><iframe title="Prévia integrada da ficha de produção" sandbox="allow-same-origin" srcDoc={previewHtml} scrolling="no" className="absolute top-0 left-0 border-0" style={{width:210*96/25.4,height:297*96/25.4,transform:`scale(${scale})`,transformOrigin:'top left',pointerEvents:'none'}} /></div>}
        </div>
      </div>
    </div>
  </Modal>;
};
