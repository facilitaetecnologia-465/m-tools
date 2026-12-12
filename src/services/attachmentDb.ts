/**
 * Armazenamento de anexos e desenhos técnicos utilizando IndexedDB.
 * Evita salvar arquivos binários grandes no LocalStorage.
 * Limite demonstrativo recomendado: 15 MB por arquivo.
 */

const DB_NAME = 'mandre_attachments_db';
const DB_VERSION = 1;
const STORE_NAME = 'files';

export const MAX_ATTACHMENT_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export interface StoredFileRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAttachmentBlob(
  id: string,
  file: File | Blob,
  name: string,
  mimeType: string
): Promise<void> {
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new Error('O arquivo excede o limite demonstrativo de 15 MB.');
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredFileRecord = {
      id,
      name,
      mimeType,
      size: file.size,
      blob: file,
      createdAt: new Date().toISOString(),
    };
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  try {
    await fetch(`/api/attachments/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': mimeType, 'X-File-Name': name }, body: await file.arrayBuffer(), credentials: 'same-origin' });
  } catch { /* mantém o cache local quando estiver offline */ }
}

export async function getAttachmentRecord(id: string): Promise<StoredFileRecord | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = async () => {
      const local = (req.result as StoredFileRecord) || null;
      if (local) return resolve(local);
      try {
        const response = await fetch(`/api/attachments/${encodeURIComponent(id)}`, { credentials: 'same-origin' });
        if (!response.ok) return resolve(null);
        const blob = await response.blob();
        resolve({ id, name: response.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/)?.[1] || 'desenho', mimeType: blob.type, size: blob.size, blob, createdAt: new Date().toISOString() });
      } catch { resolve(null); }
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteAttachmentBlob(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function downloadAttachment(id: string, fallbackName?: string): Promise<boolean> {
  const record = await getAttachmentRecord(id);
  if (!record) return false;
  const url = URL.createObjectURL(record.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = record.name || fallbackName || 'desenho-tecnico';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * Gera um desenho técnico industrial vetorial (SVG -> Blob) realista
 * para popular a base demonstrativa no IndexedDB.
 */
export function createTechnicalBlueprintSvgBlob(params: {
  osNumber: string;
  partCode: string;
  partName: string;
  material: string;
  dimensions: string;
  tolerance: string;
  roughness: string;
  variant?: 'mold-base' | 'pin' | 'cavity' | 'plate';
}): Blob {
  const {
    osNumber,
    partCode,
    partName,
    material,
    dimensions,
    tolerance,
    roughness,
    variant = 'mold-base',
  } = params;

  const geometry =
    variant === 'pin'
      ? `
      <!-- Vista Longitudinal Pino Guia -->
      <line x1="120" y1="260" x2="680" y2="260" stroke="#2563eb" stroke-width="1" stroke-dasharray="14,5,3,5"/>
      <rect x="160" y="210" width="90" height="100" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="250" y="225" width="350" height="70" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="600,225 630,235 630,285 600,295" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <!-- Cotas -->
      <line x1="160" y1="165" x2="630" y2="165" stroke="#1e40af" stroke-width="1.2"/>
      <line x1="160" y1="205" x2="160" y2="155" stroke="#1e40af" stroke-width="1"/>
      <line x1="630" y1="230" x2="630" y2="155" stroke="#1e40af" stroke-width="1"/>
      <text x="395" y="157" text-anchor="middle" font-family="monospace" font-size="14" fill="#1e3a8a" font-weight="bold">240,00 ±0,02</text>
      <line x1="670" y1="225" x2="670" y2="295" stroke="#1e40af" stroke-width="1.2"/>
      <text x="720" y="264" text-anchor="middle" font-family="monospace" font-size="14" fill="#1e3a8a" font-weight="bold">Ø32 h6</text>
      <!-- Vista Frontal -->
      <circle cx="880" cy="260" r="65" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="880" cy="260" r="45" fill="none" stroke="#0f172a" stroke-width="1.8"/>
      <line x1="800" y1="260" x2="960" y2="260" stroke="#2563eb" stroke-width="1" stroke-dasharray="10,4,2,4"/>
      <line x1="880" y1="180" x2="880" y2="340" stroke="#2563eb" stroke-width="1" stroke-dasharray="10,4,2,4"/>
    `
      : variant === 'cavity'
      ? `
      <!-- Vista Superior Cavidade -->
      <rect x="150" y="130" width="420" height="270" rx="6" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="200" y="175" width="320" height="180" rx="18" fill="#eff6ff" stroke="#0f172a" stroke-width="2"/>
      <rect x="245" y="210" width="230" height="110" rx="10" fill="none" stroke="#1e3a8a" stroke-width="1.5" stroke-dasharray="6,4"/>
      <!-- Furos de fixação M12 -->
      <circle cx="178" cy="158" r="10" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="542" cy="158" r="10" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="178" cy="372" r="10" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="542" cy="372" r="10" fill="none" stroke="#0f172a" stroke-width="2"/>
      <!-- Linhas de centro -->
      <line x1="130" y1="265" x2="590" y2="265" stroke="#2563eb" stroke-width="1" stroke-dasharray="14,5,3,5"/>
      <line x1="360" y1="110" x2="360" y2="420" stroke="#2563eb" stroke-width="1" stroke-dasharray="14,5,3,5"/>
      <!-- Corte A-A -->
      <rect x="680" y="180" width="300" height="170" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M 730 180 L 730 275 L 930 275 L 930 180" fill="none" stroke="#0f172a" stroke-width="2"/>
      <text x="830" y="160" text-anchor="middle" font-family="monospace" font-size="14" fill="#0f172a" font-weight="bold">CORTE A-A (ESCALA 1:2)</text>
      <text x="360" y="102" text-anchor="middle" font-family="monospace" font-size="14" fill="#1e3a8a" font-weight="bold">320,00 ±0,01</text>
    `
      : `
      <!-- Vista Superior Base / Placa -->
      <rect x="140" y="120" width="440" height="290" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="190" y="165" width="340" height="200" fill="none" stroke="#334155" stroke-width="1.5" stroke-dasharray="8,4"/>
      <circle cx="175" cy="155" r="14" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="545" cy="155" r="14" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="175" cy="375" r="14" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="545" cy="375" r="14" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="360" cy="265" r="46" fill="none" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="360" cy="265" r="28" fill="none" stroke="#1e40af" stroke-width="1.5"/>
      <line x1="120" y1="265" x2="600" y2="265" stroke="#2563eb" stroke-width="1" stroke-dasharray="14,5,3,5"/>
      <line x1="360" y1="100" x2="360" y2="430" stroke="#2563eb" stroke-width="1" stroke-dasharray="14,5,3,5"/>
      <!-- Vista Lateral -->
      <rect x="690" y="120" width="110" height="290" fill="none" stroke="#0f172a" stroke-width="2.5"/>
      <line x1="690" y1="155" x2="800" y2="155" stroke="#475569" stroke-width="1.2" stroke-dasharray="5,4"/>
      <line x1="690" y1="375" x2="800" y2="375" stroke="#475569" stroke-width="1.2" stroke-dasharray="5,4"/>
      <!-- Cotas -->
      <line x1="140" y1="90" x2="580" y2="90" stroke="#1e40af" stroke-width="1.2"/>
      <text x="360" y="82" text-anchor="middle" font-family="monospace" font-size="14" fill="#1e3a8a" font-weight="bold">450,00 ±0,05</text>
      <line x1="690" y1="90" x2="800" y2="90" stroke="#1e40af" stroke-width="1.2"/>
      <text x="745" y="82" text-anchor="middle" font-family="monospace" font-size="14" fill="#1e3a8a" font-weight="bold">65,00</text>
      <text x="890" y="210" font-family="monospace" font-size="13" fill="#0f172a">4x Ø24 H7</text>
      <text x="890" y="235" font-family="monospace" font-size="13" fill="#0f172a">1x Ø80 H7 PASS.</text>
      <text x="890" y="260" font-family="monospace" font-size="13" fill="#0f172a">CHANFROS 2x45°</text>
      <text x="890" y="285" font-family="monospace" font-size="13" fill="#1e40af">RUGOSIDADE: ${roughness}</text>
    `;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 760" width="1120" height="760">
  <defs>
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" stroke-width="0.6"/>
    </pattern>
  </defs>
  <rect width="1120" height="760" fill="#ffffff"/>
  <rect x="24" y="24" width="1072" height="712" fill="url(#grid)" stroke="#0f172a" stroke-width="3"/>
  <rect x="34" y="34" width="1052" height="692" fill="none" stroke="#0f172a" stroke-width="1.2"/>

  <!-- Cabeçalho Técnico -->
  <text x="56" y="64" font-family="sans-serif" font-size="13" fill="#475569" font-weight="bold">MANDRE FERRAMENTARIA &amp; USINAGEM — DESENHO TÉCNICO DE FABRICAÇÃO</text>
  <text x="1064" y="64" text-anchor="end" font-family="monospace" font-size="13" fill="#1e3a8a" font-weight="bold">DOC: ${osNumber} / ${partCode} — REV. 01</text>

  ${geometry}

  <!-- Notas Gerais -->
  <rect x="52" y="555" width="460" height="150" fill="#f8fafc" stroke="#0f172a" stroke-width="1.5"/>
  <text x="66" y="578" font-family="sans-serif" font-size="12" font-weight="bold" fill="#0f172a">NOTAS DE USINAGEM E CONTROLE DE QUALIDADE:</text>
  <text x="66" y="600" font-family="monospace" font-size="11.5" fill="#334155">1. QUEBRAR TODOS OS CANTOS VIVOS (0,5 x 45°).</text>
  <text x="66" y="620" font-family="monospace" font-size="11.5" fill="#334155">2. TOLERÂNCIA GERAL ISO 2768-mK (${tolerance}).</text>
  <text x="66" y="640" font-family="monospace" font-size="11.5" fill="#334155">3. VERIFICAR PERPENDICULARIDADE E PLANICIDADE EM MESA.</text>
  <text x="66" y="660" font-family="monospace" font-size="11.5" fill="#334155">4. IDENTIFICAR NÚMERO DA OS E CÓDIGO NA FACE LATERAL.</text>
  <text x="66" y="685" font-family="monospace" font-size="11.5" fill="#1e40af" font-weight="bold">ACABAMENTO SUPERFICIAL: ${roughness}</text>

  <!-- Legenda / Carimbo ABNT -->
  <rect x="530" y="555" width="538" height="150" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
  <line x1="530" y1="600" x2="1068" y2="600" stroke="#0f172a" stroke-width="1.2"/>
  <line x1="530" y1="650" x2="1068" y2="650" stroke="#0f172a" stroke-width="1.2"/>
  <line x1="780" y1="555" x2="780" y2="705" stroke="#0f172a" stroke-width="1.2"/>
  <line x1="930" y1="600" x2="930" y2="705" stroke="#0f172a" stroke-width="1.2"/>

  <text x="542" y="572" font-family="sans-serif" font-size="10" fill="#64748b">PEÇA / COMPONENTE</text>
  <text x="542" y="592" font-family="sans-serif" font-size="15" font-weight="bold" fill="#0f172a">${partName}</text>

  <text x="792" y="572" font-family="sans-serif" font-size="10" fill="#64748b">ORDEM DE SERVIÇO</text>
  <text x="792" y="592" font-family="monospace" font-size="16" font-weight="bold" fill="#1e3a8a">${osNumber}</text>

  <text x="542" y="618" font-family="sans-serif" font-size="10" fill="#64748b">MATERIAL ESPECIFICADO</text>
  <text x="542" y="638" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a">${material}</text>

  <text x="792" y="618" font-family="sans-serif" font-size="10" fill="#64748b">CÓDIGO PEÇA</text>
  <text x="792" y="638" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a">${partCode}</text>

  <text x="942" y="618" font-family="sans-serif" font-size="10" fill="#64748b">ESCALA</text>
  <text x="942" y="638" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a">1:2</text>

  <text x="542" y="668" font-family="sans-serif" font-size="10" fill="#64748b">DIMENSÕES PRINCIPAIS (mm)</text>
  <text x="542" y="690" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a">${dimensions}</text>

  <text x="792" y="668" font-family="sans-serif" font-size="10" fill="#64748b">TOLERÂNCIA</text>
  <text x="792" y="690" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a">${tolerance}</text>

  <text x="942" y="668" font-family="sans-serif" font-size="10" fill="#64748b">UNIDADE</text>
  <text x="942" y="690" font-family="monospace" font-size="13" font-weight="bold" fill="#0f172a">mm</text>
</svg>`;

  return new Blob([svg], { type: 'image/svg+xml' });
}
