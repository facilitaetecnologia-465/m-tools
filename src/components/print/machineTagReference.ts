import type { Machine } from '../../types';

export const REFERENCE_TEMPLATES = [
  { id: 'ref-1', name: '1. Diagonal Azul', subtitle: 'Referência · superior esquerdo', accent: 'from-sky-400 to-blue-950' },
  { id: 'ref-2', name: '2. Executive Preto', subtitle: 'Referência · superior direito', accent: 'from-neutral-950 to-slate-600' },
  { id: 'ref-3', name: '3. Engrenagem Lateral', subtitle: 'Referência · centro esquerdo', accent: 'from-slate-300 to-sky-700' },
  { id: 'ref-4', name: '4. Faixa Inclinada', subtitle: 'Referência · centro direito', accent: 'from-blue-950 to-sky-500' },
  { id: 'ref-5', name: '5. Metal Escovado', subtitle: 'Referência · inferior esquerdo', accent: 'from-zinc-300 to-neutral-900' },
  { id: 'ref-6', name: '6. Moldura Premium', subtitle: 'Referência · inferior direito', accent: 'from-sky-500 to-blue-900' },
] as const;
export type ReferenceTemplateId = typeof REFERENCE_TEMPLATES[number]['id'];
const escape = (value: string) => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

const layouts = {
  'ref-1': { h:475, height:42.75, qr:[615,75,350], brand:[55,25,480,132], label:[55,184,510,36], code:[60,225,505,100], codeFont:112, info:[70,332,485,80], footer:[58,416,500,59], logo:'brand-horizontal.svg', nameFont:28 },
  'ref-2': { h:475, height:42.75, qr:[615,75,345], brand:[55,25,465,110], label:[65,178,500,36], code:[65,220,500,105], codeFont:112, info:[72,331,480,80], footer:[163,423,470,52], logo:'brand-white.svg', nameFont:28 },
  'ref-3': { h:370, height:33.3, qr:[715,22,270], brand:[40,35,235,240], label:[335,57,365,35], code:[333,99,365,110], codeFont:94, info:[337,220,355,76], footer:[55,315,490,55], logo:'brand-vertical.svg', nameFont:25 },
  'ref-4': { h:370, height:33.3, qr:[680,25,280], brand:[154,12,430,96], label:[190,126,465,32], code:[194,159,465,82], codeFont:100, info:[204,247,452,65], footer:[223,315,565,55], logo:'brand-horizontal.svg', nameFont:26 },
  'ref-5': { h:400, height:36, qr:[715,22,270], brand:[44,43,225,260], label:[336,60,365,35], code:[334,105,365,110], codeFont:94, info:[336,229,357,80], footer:[55,340,490,60], logo:'brand-stacked.svg', nameFont:25 },
  'ref-6': { h:400, height:36, qr:[675,30,300], brand:[76,27,475,104], label:[83,145,520,35], code:[82,181,520,103], codeFont:103, info:[112,283,490,61], footer:[255,350,530,50], logo:'brand-horizontal.svg', nameFont:26 },
} as const;

export function referencePageSpec(id: ReferenceTemplateId, orientation: 'portrait'|'landscape') {
  if (orientation === 'portrait') return { width:50, height:90, columns:3, perPage:6, qrSize:42, sizeLabel:'50 × 90 mm · 6/A4' };
  const layout = layouts[id];
  const perPage = layout.height < 34 ? 12 : 10;
  return { width:90, height:layout.height, columns:2, perPage, qrSize:Math.round(layout.qr[2]*.09*10)/10, sizeLabel:`90 × ${String(layout.height).replace('.',',')} mm · ${perPage}/A4` };
}

export const REFERENCE_TAG_STYLES = `
  .sheet .tags { grid-template-columns:repeat(var(--cols),var(--cut-w)); }
  .sheet .cut { width:var(--cut-w); height:var(--cut-h); }
  .reference-tag { position:relative; width:var(--tag-w); height:var(--tag-h); --unit:calc(var(--tag-w) / 1000); display:block; overflow:hidden; border:.15mm solid #777c83; border-radius:2.2mm; color:#051526; background:#fff; }
  .reference-tag * { box-sizing:border-box; }
  .reference-art { position:absolute; inset:0; width:100%; height:100%; object-fit:fill; }
  .reference-tag .ref-brand { position:absolute; object-fit:contain; }
  .reference-tag .ref-label { position:absolute; display:flex; align-items:center; justify-content:center; font-family:Arial,sans-serif; font-size:calc(var(--unit) * 29); font-weight:800; line-height:1; white-space:nowrap; letter-spacing:calc(var(--unit) * -.5); }
  .reference-tag .ref-code { position:absolute; display:flex; align-items:center; justify-content:center; font-family:'Arial Black',Arial,sans-serif; font-weight:900; letter-spacing:calc(var(--unit) * -3); line-height:1; white-space:nowrap; color:#00152c; }
  .reference-tag.ref-2 .ref-code { color:#070b13; }
  .reference-landscape.ref-3 .ref-label,.reference-landscape.ref-5 .ref-label { font-size:calc(var(--unit) * 23); }
  .reference-landscape.ref-3 .ref-machine-name,.reference-landscape.ref-5 .ref-machine-name { font-family:'Arial Narrow',Arial,sans-serif; }
  .reference-landscape.ref-3 .ref-machine-meta,.reference-landscape.ref-5 .ref-machine-meta { font-family:'Arial Narrow',Arial,sans-serif; font-size:calc(var(--unit) * 19 * var(--meta-scale,1)); }
  .reference-tag .ref-qr { position:absolute; background:#fff; border:calc(var(--unit) * 3) solid #14528d; border-radius:calc(var(--unit) * 29); overflow:hidden; padding:calc(var(--unit) * 3); }
  .reference-tag .ref-qr img { display:block; width:100%; height:100%; image-rendering:pixelated; }
  .reference-tag .ref-info { position:absolute; display:flex; align-items:flex-start; gap:calc(var(--unit) * 10); overflow:hidden; }
  .ref-pin { width:calc(var(--unit) * 27); height:calc(var(--unit) * 35); flex-shrink:0; object-fit:contain; }
  .ref-info-copy { flex:1; min-width:0; }
  .ref-machine-name { font-family:Arial,sans-serif; font-weight:700; line-height:1.08; color:#080d14; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; letter-spacing:calc(var(--unit) * -.6); }
  .ref-machine-meta { font-family:Arial,sans-serif; font-size:calc(var(--unit) * 20 * var(--meta-scale,1)); color:#10131b; line-height:1.13; margin-top:calc(var(--unit) * 5); display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
  .reference-tag .ref-footer { position:absolute; display:flex; justify-content:center; align-items:center; gap:calc(var(--unit) * 13); font-family:Arial,sans-serif; font-size:calc(var(--unit) * 21); font-weight:700; color:white; white-space:nowrap; line-height:1; letter-spacing:calc(var(--unit) * -.3); }
  .ref-phone { display:block; width:calc(var(--unit) * 28); height:calc(var(--unit) * 40); object-fit:contain; flex-shrink:0; }
  .reference-portrait .ref-label { font-size:calc(var(--unit) * 43); }
  .reference-portrait .ref-machine-meta { font-size:calc(var(--unit) * 30 * var(--meta-scale,1)); }
  .reference-portrait .ref-footer { font-size:calc(var(--unit) * 31); gap:calc(var(--unit) * 15); }
  .reference-portrait .ref-pin { width:calc(var(--unit) * 38); height:calc(var(--unit) * 48); }
  .reference-portrait .ref-phone { width:calc(var(--unit) * 42); height:calc(var(--unit) * 65); }
`;

export function buildReferenceTag(machine: Machine, qr: string, id: ReferenceTemplateId, assetBase: string, orientation: 'portrait'|'landscape') {
  const l = layouts[id];
  const portrait = orientation === 'portrait';
  const h = portrait ? 1800 : l.h;
  const spec = referencePageSpec(id,orientation);
  const position = ([x,y,w,height]:readonly number[])=>`left:${x/10}%;top:${y/h*100}%;width:${w/10}%;height:${height/h*100}%;`;
  const logo = portrait ? (id==='ref-2' ? 'brand-white.svg' : 'brand-horizontal.svg') : l.logo;
  const brand = portrait ? [85,35,830,220] : l.brand;
  const label = portrait ? [65,300,870,85] : l.label;
  const code = portrait ? [50,385,900,190] : l.code;
  const info = portrait ? [75,1490,855,170] : l.info;
  const footer = portrait ? [60,1685,880,100] : l.footer;
  const [qx,qy,qs] = portrait ? [80,625,840] : l.qr;
  const codeFont = (portrait ? 159 : l.codeFont) * Math.min(1,8/Math.max(1,machine.code.length));
  const nameFont = (portrait ? 46 : l.nameFont) * (machine.name.length>30 ? .78 : 1);
  const assets = escape(assetBase);
  return `<article class="reference-tag ${id} reference-${orientation}" aria-label="Etiqueta ${escape(machine.code)}" style="--tag-w:${spec.width}mm;--tag-h:${spec.height}mm">
    <img class="reference-art" src="${assets}/reference-${id.slice(4)}${portrait ? '-portrait' : ''}.svg" alt="" />
    <img class="ref-brand" src="${assets}/${logo}" alt="M.André Tools Ferramentaria" style="${position(brand)}" />
    <div class="ref-label" style="${position(label)}">IDENTIFICAÇÃO DO RECURSO</div>
    <div class="ref-code" style="${position(code)}font-size:calc(var(--unit) * ${codeFont})">${escape(machine.code)}</div>
    <div class="ref-qr" style="${position([qx,qy,qs,qs])}"><img src="${escape(qr)}" alt="QR Code ${escape(machine.code)}" /></div>
    <div class="ref-info" style="${position(info)}--meta-scale:${`${machine.sector} · ${machine.type}`.length>35 ? .8 : 1}"><img class="ref-pin" src="${assets}/location.svg" alt="" /><div class="ref-info-copy"><div class="ref-machine-name" style="font-size:calc(var(--unit) * ${nameFont})">${escape(machine.name)}</div><div class="ref-machine-meta">${escape(machine.sector)} · ${escape(machine.type)}</div></div></div>
    <div class="ref-footer" style="${position(footer)}"><img class="ref-phone" src="${assets}/scan-phone.svg" alt="" />ESCANEIE PARA APONTAR PRODUÇÃO</div>
  </article>`;
}
