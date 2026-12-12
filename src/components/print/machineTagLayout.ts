import type { Machine } from '../../types';
import { buildReferenceTag, REFERENCE_TAG_STYLES, REFERENCE_TEMPLATES, referencePageSpec } from './machineTagReference.ts';
import type { ReferenceTemplateId } from './machineTagReference.ts';

export type QRTemplateId = 'classic' | 'dark' | 'safety' | 'horizontal' | ReferenceTemplateId;
export type TagOrientation = 'portrait' | 'landscape';
export const TAG_TEMPLATES = [
  ...REFERENCE_TEMPLATES,
  { id: 'classic', name: '1. Clássico Industrial', subtitle: 'Branco e marinho · identificação limpa', accent: 'from-blue-600 to-slate-900' },
  { id: 'dark', name: '2. Dark Executive', subtitle: 'Preto e grafite · contraste elegante', accent: 'from-neutral-950 to-neutral-600' },
  { id: 'safety', name: '3. Alta Visibilidade', subtitle: 'Amarelo industrial · QR em destaque', accent: 'from-amber-400 to-neutral-900' },
  { id: 'horizontal', name: '4. Placa Patrimonial', subtitle: 'Placa técnica · acabamento em grafite', accent: 'from-slate-400 to-slate-700' },
] as const;

export const tagPageSpec = (orientation: TagOrientation, template: QRTemplateId = 'classic') => {
  if (template.startsWith('ref-')) return referencePageSpec(template as ReferenceTemplateId,orientation);
  return orientation === 'portrait'
    ? { width:50,height:90,perPage:6,columns:3,qrSize:42,sizeLabel:'50 × 90 mm · 6/A4' }
    : { width:90,height:50,perPage:8,columns:2,qrSize:42,sizeLabel:'90 × 50 mm · 8/A4' };
};

export const escapeTagHtml = (value: string) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const TAG_STYLES = `
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html,body { margin:0; padding:0; font-family:Arial, sans-serif; color:#171717; background:white; }
  .sheet { width:210mm; height:297mm; padding:9mm 8mm; break-after:page; overflow:hidden; }
  .sheet:last-child { break-after:auto; }
  .sheet-note { text-align:center; font-size:8pt; color:#525252; height:14mm; line-height:1.5; }
  .tags { display:grid; justify-content:center; gap:6mm; }
  .portrait .tags { grid-template-columns:repeat(3,54mm); }
  .landscape .tags { grid-template-columns:repeat(2,94mm); }
  .cut { padding:1.6mm; border:.2mm dashed #a3a3a3; width:54mm; height:94mm; break-inside:avoid; }
  .landscape .cut { width:94mm; height:54mm; }
  .tag { --ink:#10233b; --muted:#526071; --surface:#fff; --band:#10233b; --band-ink:#fff;
    position:relative; width:50mm; height:90mm; padding:2mm; border:.4mm solid var(--ink); border-radius:2mm;
    background:var(--surface); color:var(--ink); display:grid; grid-template-columns:minmax(0,1fr);
    grid-template-rows:9mm 11mm 42mm minmax(0,1fr) 5mm; gap:1.2mm; overflow:hidden; }
  .tag > * { min-width:0; min-height:0; }
  .brand { display:flex; align-items:center; justify-content:center; background:#fff; border-radius:.7mm; padding:.5mm 1mm; }
  .brand img { display:block; max-width:100%; max-height:100%; object-fit:contain; }
  .identity { background:var(--band); color:var(--band-ink); text-align:center; border-radius:.8mm; display:flex; flex-direction:column; justify-content:center; padding:.6mm 1mm; }
  .eyebrow { font-size:5pt; letter-spacing:.7pt; font-weight:700; line-height:1.3; }
  .code { font-size:16pt; font-weight:900; line-height:1.15; overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .code.long { font-size:11pt; }
  .qr { width:42mm; height:42mm; padding:0; background:#fff; border-radius:1mm; justify-self:center; align-self:center; overflow:hidden; }
  .qr img { display:block; width:100%; height:100%; image-rendering:pixelated; }
  .info { display:flex; flex-direction:column; justify-content:center; gap:.8mm; text-align:center; overflow:hidden; }
  .name { font-size:7.5pt; font-weight:700; line-height:1.2; overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .meta { font-size:5.7pt; line-height:1.25; color:var(--muted); overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .footer { border-top:.2mm solid #d4d4d4; display:flex; align-items:center; justify-content:center; text-align:center; font-size:5pt; font-weight:700; letter-spacing:.3pt; padding:.6mm; }
  .dark { --ink:#fafafa; --muted:#c7c7c7; --surface:#101010; --band:#292929; --band-ink:#fff; border-color:#101010; }
  .dark .identity { border:.2mm solid #555; }
  .dark .footer { border-color:#444; color:#e5e5e5; }
  .safety { --ink:#171717; --band:#facc15; --band-ink:#171717; border-color:#171717; padding-top:3.3mm; padding-bottom:3.3mm; grid-template-rows:8mm 10mm 42mm minmax(0,1fr) 4mm; gap:1mm; }
  .safety:before,.safety:after { content:''; position:absolute; left:0; right:0; height:1.8mm; background:repeating-linear-gradient(-45deg,#facc15 0,#facc15 2mm,#171717 2mm,#171717 4mm); }
  .safety:before { top:0; } .safety:after { bottom:0; }
  .safety .identity { border:.25mm solid #171717; }
  .safety .footer { background:#171717; color:#facc15; border:0; border-radius:.6mm; }
  .horizontal { --ink:#252b32; --muted:#525a64; --band:#eceff2; --band-ink:#252b32; border:.5mm solid #525a64; }
  .horizontal .identity { border-left:1mm solid #525a64; }
  .horizontal .footer { color:#525a64; }
  .landscape .tag { width:90mm; height:50mm; grid-template-columns:minmax(0,1fr) 42mm; grid-template-rows:9mm 11mm minmax(0,1fr) 4mm; column-gap:2mm; row-gap:1mm; }
  .landscape .brand { grid-column:1; grid-row:1; }
  .landscape .identity { grid-column:1; grid-row:2; }
  .landscape .info { grid-column:1; grid-row:3; text-align:left; }
  .landscape .footer { grid-column:1; grid-row:4; font-size:4.6pt; }
  .landscape .qr { grid-column:2; grid-row:1 / 5; }
  .landscape .name { font-size:7.3pt; }
  .landscape .meta { font-size:5.5pt; }
  .landscape .safety { padding-left:3.3mm; padding-right:3.3mm; padding-top:2mm; padding-bottom:2mm; column-gap:1.5mm; }
  .landscape .safety:before,.landscape .safety:after { top:0; bottom:0; width:1.8mm; height:auto; }
  .landscape .safety:before { left:0; right:auto; } .landscape .safety:after { right:0; left:auto; }
  .single { width:max-content; }
  .single .tag { border-radius:2mm; }
  @media print { body { background:#fff; } }
  ${REFERENCE_TAG_STYLES}
`;

export function buildMachineTag(machine: Machine, qr: string, template: QRTemplateId, logo: string, orientation: TagOrientation = 'portrait') {
  if (template.startsWith('ref-')) return buildReferenceTag(machine,qr,template as ReferenceTemplateId,`${logo.slice(0,logo.lastIndexOf('/'))}/machine-tags`,orientation);
  const e = escapeTagHtml;
  return `<article class="tag ${template}" aria-label="Etiqueta ${e(machine.code)}">
    <div class="brand"><img src="${e(logo)}" alt="M.André Tools" /></div>
    <div class="identity"><div class="eyebrow">${template === 'safety' ? 'EQUIPAMENTO' : template === 'horizontal' ? 'IDENTIFICAÇÃO DO RECURSO' : 'MÁQUINA / PRODUÇÃO'}</div><div class="code ${machine.code.length > 10 ? 'long' : ''}">${e(machine.code)}</div></div>
    <div class="qr"><img src="${e(qr)}" alt="QR Code ${e(machine.code)}" /></div>
    <div class="info"><div class="name">${e(machine.name)}</div><div class="meta">${e(machine.sector)} · ${e(machine.type)}</div></div>
    <div class="footer">ESCANEIE PARA APONTAR PRODUÇÃO</div>
  </article>`;
}

export function buildTagDocument(machines: Machine[], qrMap: Record<string,string>, template: QRTemplateId, orientation: TagOrientation, origin: string, single = false, preview?: { page: number; total: number }) {
  const spec = tagPageSpec(orientation,template);
  const tag = (m: Machine) => buildMachineTag(m, qrMap[m.id] || '', template, `${origin}/logo-mandre.png`,orientation);
  const pages = [];
  for (let i = 0; i < machines.length; i += spec.perPage) {
    pages.push(`<section class="sheet" style="--cut-w:${spec.width+4}mm;--cut-h:${spec.height+4}mm;--cols:${spec.columns}"><div class="sheet-note">M.André Tools · ${TAG_TEMPLATES.find(t => t.id === template)!.name} · ${spec.sizeLabel}<br />${orientation === 'portrait' ? 'Vertical' : 'Horizontal'} · Folha ${preview?.page ?? Math.floor(i / spec.perPage) + 1}/${preview?.total ?? Math.ceil(machines.length / spec.perPage)} · Imprimir em escala 100%</div><div class="tags">${machines.slice(i,i+spec.perPage).map(m => `<div class="cut">${tag(m)}</div>`).join('')}</div></section>`);
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><title>Etiquetas QR · M.André Tools</title><style>${TAG_STYLES}</style></head><body class="${orientation} ${single ? 'single' : ''}">${single ? machines.slice(0,1).map(tag).join('') : pages.join('')}</body></html>`;
}
