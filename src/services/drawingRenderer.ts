import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { AttachmentMeta } from '../types';
import { getAttachmentRecord } from './attachmentDb';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RenderedDrawingPage {
  id: string;
  attachmentId: string;
  fileName: string;
  label: string;
  partSummary?: string;
  pageNumber: number;
  totalPages: number;
  dataUrl: string;
  width: number;
  height: number;
  isLandscape: boolean;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Rasteriza um SVG para PNG em alta resolução (2x) via Canvas.
 * Evita que navegadores/impressoras imprimam <img src="data:image/svg+xml"> em branco ou cortado.
 */
async function rasterizeSvgBlobToPng(blob: Blob): Promise<{ dataUrl: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objectUrl);
    const natW = img.naturalWidth || 1120;
    const natH = img.naturalHeight || 760;
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = natW * scale;
    canvas.height = natH * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const fallback = await blobToDataUrl(blob);
      return { dataUrl: fallback, width: natW, height: natH };
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, natW, natH);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: natW,
      height: natH,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Renderiza todas as páginas de um PDF em PNG de alta nitidez (escala 2x) para impressão direta.
 */
async function renderPdfBlobToPngPages(
  blob: Blob
): Promise<{ dataUrl: string; width: number; height: number }[]> {
  const arrayBuffer = await blob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const pages: { dataUrl: string; width: number; height: number }[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    pages.push({
      dataUrl: canvas.toDataURL('image/png'),
      width: viewport.width,
      height: viewport.height,
    });
  }

  return pages;
}

/**
 * Carrega e renderiza um anexo do IndexedDB (PDF, SVG, PNG, JPG, JPEG) em imagens prontas para tela e impressão.
 */
export async function renderAttachmentForPrint(
  meta: AttachmentMeta,
  label: string,
  partSummary?: string
): Promise<RenderedDrawingPage[]> {
  const rec = await getAttachmentRecord(meta.id);
  if (!rec) return [];

  const mime = (rec.mimeType || meta.mimeType || '').toLowerCase();
  const lowerName = meta.name.toLowerCase();

  // 1. PDF -> converte todas as páginas em PNG nítido
  if (mime.includes('pdf') || lowerName.endsWith('.pdf')) {
    try {
      const pdfPages = await renderPdfBlobToPngPages(rec.blob);
      return pdfPages.map((p, idx) => ({
        id: `${meta.id}_p${idx + 1}`,
        attachmentId: meta.id,
        fileName: meta.name,
        label,
        partSummary,
        pageNumber: idx + 1,
        totalPages: pdfPages.length,
        dataUrl: p.dataUrl,
        width: p.width,
        height: p.height,
        isLandscape: p.width > p.height,
      }));
    } catch (err) {
      console.error('Erro ao renderizar PDF para impressão:', err);
      return [];
    }
  }

  // 2. SVG -> rasteriza em PNG 2x
  if (mime.includes('svg') || lowerName.endsWith('.svg')) {
    const rendered = await rasterizeSvgBlobToPng(rec.blob);
    return [
      {
        id: `${meta.id}_p1`,
        attachmentId: meta.id,
        fileName: meta.name,
        label,
        partSummary,
        pageNumber: 1,
        totalPages: 1,
        dataUrl: rendered.dataUrl,
        width: rendered.width,
        height: rendered.height,
        isLandscape: rendered.width > rendered.height,
      },
    ];
  }

  // 3. Imagens raster (PNG, JPG, JPEG, WebP)
  const dataUrl = await blobToDataUrl(rec.blob);
  let width = 1000;
  let height = 700;
  try {
    const img = await loadImage(dataUrl);
    width = img.naturalWidth || width;
    height = img.naturalHeight || height;
  } catch {
    // fallback dimensions
  }

  return [
    {
      id: `${meta.id}_p1`,
      attachmentId: meta.id,
      fileName: meta.name,
      label,
      partSummary,
      pageNumber: 1,
      totalPages: 1,
      dataUrl,
      width,
      height,
      isLandscape: width > height,
    },
  ];
}
