import type { AppState, AttachmentMeta, Operation, Part, WorkOrder } from '../../types';
import type { RenderedDrawingPage } from '../../services/drawingRenderer';

export type ProductionPrintScope = 'parts' | 'operations';
export interface PrintUnit { key: string; part?: Part; operations: Operation[]; attachment?: AttachmentMeta; }
export interface ProductionSheet { key: string; unit: PrintUnit; operations: Operation[]; instructions: string; drawing?: RenderedDrawingPage; continuation: number; continuations: number; }
export const e = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const date = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : v;

export function printUnits(os: WorkOrder, scope: ProductionPrintScope, selected: string[]): PrintUnit[] {
  return os.parts.flatMap(part => {
    const operations = part.operations.slice().sort((a,b) => a.sequence-b.sequence);
    if (scope === 'parts' || !operations.length) return selected.includes(part.id) ? [{ key: part.id, part, operations }] : [];
    return operations.filter(op => selected.includes(`${part.id}/${op.id}`)).map(op => ({ key: `${part.id}/${op.id}`, part, operations: [op] }));
  });
}

export function productionUnitUrl(os: WorkOrder, unit: PrintUnit, origin: string, scope: ProductionPrintScope) {
  const base = origin.replace(/\/$/, '');
  if (scope === 'operations' && unit.part && unit.operations.length === 1) return `${base}/colaborador/executar/${encodeURIComponent(os.id)}/${encodeURIComponent(unit.part.id)}/${encodeURIComponent(unit.operations[0].id)}`;
  return `${base}/colaborador/ordens/${encodeURIComponent(os.id)}${unit.part ? `/${encodeURIComponent(unit.part.id)}` : ''}`;
}

export function splitInstructions(text: string, limit = 450): string[] {
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining) {
    let end = Math.min(limit, remaining.length);
    // Limita também quebras de linha para instruções com muitos parágrafos curtos.
    const lines = [...remaining.slice(0,end).matchAll(/\n/g)];
    if (lines.length > 6) end = lines[5].index! + 1;
    else if (remaining.length > limit) { const space = remaining.lastIndexOf(' ',end); if (space > limit / 2) end = space; }
    chunks.push(remaining.slice(0,end).trim()); remaining = remaining.slice(end).trim();
  }
  return chunks.length ? chunks : [''];
}

export function workOrderSheets(os: WorkOrder, units: PrintUnit[], drawings: Record<string,RenderedDrawingPage[]>, includeDrawings: boolean, drawingsSeparate = false): ProductionSheet[] {
  return units.flatMap(unit => {
    const instructions = [os.description && `Projeto: ${os.description}`, os.notes && `Observações da OS: ${os.notes}`, unit.part?.description && `Peça: ${unit.part.description}`, ...unit.operations.filter(op => op.notes).map(op => `Etapa ${op.sequence}: ${op.notes}`)].filter(Boolean).join('\n');
    const texts = splitInstructions(instructions);
    const chunks = Math.max(1, Math.ceil(unit.operations.length / 3), texts.length);
    const attachment = unit.attachment || unit.part?.drawing;
    const images = includeDrawings && attachment ? drawings[attachment.id] || [] : [];
    const sheetImages: (RenderedDrawingPage | undefined)[] = images.length && !drawingsSeparate ? images : [undefined];
    const infoSheets = sheetImages.flatMap((drawing, drawingIndex) => Array.from({length:chunks}, (_,index) => ({
      key: `${unit.key}/${drawingIndex}/${index}`, unit,
      operations: unit.operations.slice(index*3,index*3+3), instructions: texts[index] || '', drawing,
      continuation: index + 1, continuations: chunks,
    })));
    if (!drawingsSeparate || !images.length) return infoSheets;
    return [...infoSheets, ...images.map((drawing, drawingIndex) => ({ key: `${unit.key}/drawing/${drawingIndex}`, unit, operations: [], instructions: '', drawing, continuation: 1, continuations: 1 }))];
  });
}

export const PRODUCTION_PRINT_STYLES = `
  @page { size:A4 portrait; margin:0; }
  * { box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  html,body { margin:0; padding:0; background:#fff; color:#172538; font-family:Arial,sans-serif; font-size:8pt; line-height:1.3; }
  .sheet { width:210mm; height:297mm; padding:10mm; display:flex; flex-direction:column; gap:2mm; break-after:page; }
  .sheet:last-child { break-after:auto; }
  .head { display:grid; grid-template-columns:minmax(0,1fr) 67mm; gap:4mm; min-height:29mm; flex-shrink:0; border-bottom:.6mm solid #10233b; padding-bottom:2mm; }
  .logo { width:42mm; height:11mm; object-fit:contain; object-position:left center; }
  .title { font-size:12pt; font-weight:800; margin:1mm 0; overflow-wrap:anywhere; }
  .caption { font-size:6.8pt; color:#526071; }
  .identifier { display:flex; align-items:center; justify-content:flex-end; gap:3mm; }
  .number { font-family:monospace; font-size:14pt; font-weight:800; }
  .qr { width:26mm; height:26mm; object-fit:contain; flex-shrink:0; }
  .meta { display:grid; grid-template-columns:1fr 1fr; gap:0; border:.25mm solid #cbd5e1; flex-shrink:0; }
  .meta div { padding:1.3mm 2mm; min-width:0; overflow-wrap:anywhere; }
  .label { display:block; font-size:6pt; text-transform:uppercase; letter-spacing:.3pt; color:#64748b; }
  .piece { padding:2mm; background:#eff4fa; border-left:1mm solid #2563eb; flex-shrink:0; }
  .piece strong { font-size:10pt; }
  .technical { white-space:pre-wrap; overflow-wrap:anywhere; padding:2mm; border:.25mm solid #d5dde7; font-size:8pt; flex-shrink:0; }
  table { width:100%; border-collapse:collapse; table-layout:fixed; font-size:7.3pt; flex-shrink:0; }
  th { background:#10233b; color:#fff; font-size:6.5pt; text-align:left; padding:1.5mm; }
  td { border:.2mm solid #d5dde7; padding:1.5mm; vertical-align:top; overflow-wrap:anywhere; }
  .drawing-title { display:flex; justify-content:space-between; gap:3mm; font-size:6.8pt; color:#526071; flex-shrink:0; }
  .drawing { flex:1 1 0; min-height:65mm; border:.3mm solid #cbd5e1; border-radius:1mm; padding:2mm; display:flex; align-items:center; justify-content:center; }
  .drawing img { width:100%; height:100%; min-height:0; object-fit:contain; }
  .empty { color:#64748b; text-align:center; font-size:9pt; }
  .footer { flex-shrink:0; border-top:.3mm solid #10233b; padding-top:2mm; display:flex; justify-content:space-between; gap:3mm; font-size:6.5pt; color:#526071; }
`;

export function buildProductionDocument(os: WorkOrder, sheets: ProductionSheet[], state: Pick<AppState,'clients'|'operators'|'machines'|'operationTypes'>, qrMap: Record<string,string>, origin: string, pageOffset = 0, total = sheets.length) {
  const client = state.clients.find(c => c.id === os.clientId)?.name || 'Não informado';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><title>${e(os.number)} · Fichas de produção</title><style>${PRODUCTION_PRINT_STYLES}</style></head><body>${sheets.map((sheet,index) => {
    const part = sheet.unit.part;
    const operations = sheet.operations;
    const originalOps = sheet.unit.operations;
    const stage = part && sheet.unit.key === `${part.id}/${originalOps[0]?.id}` ? originalOps[0] : undefined;
    const label = stage ? `Etapa ${stage.sequence} · ${state.operationTypes.find(t => t.id === stage.operationTypeId)?.name || 'Operação'}` : part ? 'Ficha da peça / roteiro' : 'Anexo geral da OS';
    return `<section class="sheet">
      <header class="head"><div><img class="logo" src="${e(origin)}/logo-mandre.png" alt="M.André Tools" /><div class="title">${e(os.toolName)}</div><div class="caption">FICHA DE PRODUÇÃO · ${e(label)}</div></div><div class="identifier"><div><div class="number">${e(os.number)}</div><div class="caption">${e(os.priority)} · ${e(os.status)}</div><div class="caption">${os.routingOpen ? 'Roteiro em definição' : 'Roteiro cadastrado'}</div></div>${qrMap[sheet.unit.key] ? `<img class="qr" src="${e(qrMap[sheet.unit.key])}" alt="QR da peça ou etapa" />` : ''}</div></header>
      <div class="meta"><div><span class="label">Cliente</span><strong>${e(client)}</strong></div><div><span class="label">Emissão / prazo da OS</span>${e(date(os.openedAt))} / <strong>${e(date(os.dueDate))}</strong></div></div>
      <div class="piece"><strong>${part ? `${e(part.code)} · ${e(part.name)}` : e(sheet.unit.attachment?.name || 'Anexo geral')}</strong><div class="caption">${part ? `Quantidade do lote: ${e(part.quantity)} · Prazo da peça: ${e(date(part.dueDate))} · Responsável: ${e(state.operators.find(o => o.id === part.operatorId)?.name || 'A definir')}` : 'Documento complementar identificado com a OS'}${sheet.continuations > 1 ? ` · Informações ${sheet.continuation}/${sheet.continuations}` : ''}</div></div>
      ${sheet.instructions ? `<div class="technical">${e(sheet.instructions)}</div>` : ''}
      ${operations.length ? `<table><thead><tr><th style="width:8%">Etapa</th><th style="width:24%">Operação</th><th style="width:28%">Máquina</th><th style="width:25%">Colaborador</th><th style="width:15%">Previsto</th></tr></thead><tbody>${operations.map(op => `<tr><td>${e(op.sequence)}</td><td><strong>${e(state.operationTypes.find(t => t.id === op.operationTypeId)?.name || 'A definir')}</strong><br />${e(op.status)}</td><td>${e(state.machines.find(m => m.id === op.machineId)?.code || 'Definir na execução')}</td><td>${e(state.operators.find(o => o.id === op.operatorId)?.name || 'Definir na execução')}</td><td>${op.estimatedMinutes > 0 ? `${e(op.estimatedMinutes)} min` : 'Sem estimativa'}</td></tr>`).join('')}</tbody></table>` : `<div class="caption">${originalOps.length ? 'Continuação das informações técnicas da peça / etapa.' : 'Roteiro a definir durante a produção.'}</div>`}
      <div class="drawing-title"><strong>DESENHO TÉCNICO · ${e(part?.code || 'OS')}</strong><span>${sheet.drawing ? `${e(sheet.drawing.fileName)} · ${sheet.drawing.pageNumber}/${sheet.drawing.totalPages}` : 'Sem desenho nesta ficha'}</span></div>
      <div class="drawing">${sheet.drawing ? `<img src="${e(sheet.drawing.dataUrl)}" alt="Desenho ${e(part?.name || sheet.drawing.label)}" />` : `<div class="empty">${part?.drawing ? 'Impressão sem desenho técnico.' : 'Desenho técnico não vinculado a esta peça.'}<br />Consulte o responsável antes de produzir sem referência técnica.</div>`}</div>
      <footer class="footer"><span>Início: ____/____ ____:____ &nbsp; Fim: ____/____ ____:____<br />Conferência / responsável: _______________________</span><span>${e(os.number)} · ${e(part?.code || 'ANEXO')}<br />Folha ${index+1+pageOffset}/${total} · QR abre este item no colaborador</span></footer>
    </section>`;
  }).join('')}</body></html>`;
}
