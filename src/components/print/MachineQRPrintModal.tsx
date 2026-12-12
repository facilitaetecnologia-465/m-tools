import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Printer,
  QrCode,
  CheckSquare,
  Square,
  Loader2,
  Maximize2,
  LayoutGrid,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Machine } from '../../types';
import { useApp } from '../../context/AppContext';

import { buildTagDocument, QRTemplateId, TagOrientation, TAG_TEMPLATES as TEMPLATES, tagPageSpec } from './machineTagLayout';

type PreviewMode = 'single' | 'a4';
interface MachineQRPrintModalProps {
  open: boolean;
  onClose: () => void;
  initialMachineIds?: string[];
}

const TagPreview: React.FC<{ html: string; width: number; height: number; single: boolean }> = ({ html, width, height, single }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(480);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(entries => setAvailable(entries[0].contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const pixelWidth = width * 96 / 25.4;
  const pixelHeight = height * 96 / 25.4;
  const scale = Math.min(available / pixelWidth, single ? (width > height ? 1.65 : 1.25) : 1);
  return <div ref={ref} className="w-full flex justify-center">
    <div className="relative shrink-0 shadow-lg bg-white" style={{ width: pixelWidth * scale, height: pixelHeight * scale }}>
      <iframe title={single ? 'Prévia fiel da etiqueta' : 'Prévia fiel da folha A4'} srcDoc={html} sandbox="allow-same-origin" scrolling="no" className="absolute top-0 left-0 border-0" style={{ width: pixelWidth, height: pixelHeight, transform: `scale(${scale})`, transformOrigin: 'top left', pointerEvents: 'none' }} />
    </div>
  </div>;
};

export const MachineQRPrintModal: React.FC<MachineQRPrintModalProps> = ({
  open,
  onClose,
  initialMachineIds,
}) => {
  const { state, addToast } = useApp();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [template, setTemplate] = useState<QRTemplateId>('ref-1');
  const [orientation, setOrientation] = useState<TagOrientation>('landscape');
  const [previewPage, setPreviewPage] = useState(0);
  const [qrError, setQrError] = useState(false);
  const [templateGroup, setTemplateGroup] = useState<'reference'|'legacy'>('reference');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('single');
  const [focusedIndex, setFocusedIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    if (initialMachineIds && initialMachineIds.length > 0) {
      setSelectedIds(initialMachineIds);
    } else {
      setSelectedIds(state.machines.map((m) => m.id));
    }
    setFocusedIndex(0);
  }, [open, initialMachineIds, state.machines]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setGenerating(true);
    setQrError(false);

    Promise.all(
      state.machines.map(async (m) => {
        const targetUrl = `${window.location.origin}/colaborador?maquina=${encodeURIComponent(
          m.id
        )}`;
        const dataUrl = await QRCode.toDataURL(targetUrl, {
          width: 800,
          margin: 4,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#000000',
            light: '#ffffff',
          },
        });
        return [m.id, dataUrl] as const;
      })
    )
      .then((entries) => {
        if (!cancelled) setQrMap(Object.fromEntries(entries));
      })
      .catch(() => {
        if (!cancelled) {
          setQrError(true);
          addToast({ type: 'error', title: 'Não foi possível gerar os QR Codes. Feche e abra a janela para tentar novamente.' });
        }
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, state.machines, addToast]);

  useEffect(() => setPreviewPage(0), [orientation, template, selectedIds]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedMachines: Machine[] = state.machines.filter((m) =>
    selectedIds.includes(m.id)
  );
  const pageSpec = tagPageSpec(orientation,template);
  const pageCount = Math.ceil(selectedMachines.length / pageSpec.perPage);
  const safePage = Math.min(previewPage, Math.max(0, pageCount - 1));
  const safeIdx = Math.min(focusedIndex, Math.max(0, selectedMachines.length - 1));
  const focusedMachine = selectedMachines[safeIdx];

  const triggerIframePrint = (machinesToPrint: Machine[]) => {
    if (machinesToPrint.length === 0) {
      addToast({ type: 'warning', title: 'Selecione ao menos uma máquina para imprimir.' });
      return;
    }

    if (generating || qrError || machinesToPrint.some(m => !qrMap[m.id])) {
      addToast({ type: 'warning', title: 'Aguarde a geração de todos os QR Codes antes de imprimir.' });
      return;
    }
    const html = buildTagDocument(machinesToPrint, qrMap, template, orientation, window.location.origin);

    const existing = document.getElementById('mandre-qr-print-iframe');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'mandre-qr-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(html);
    doc.close();

    const waitAndPrint = async () => {
      const imgs = Array.from(doc.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? img.decode?.().catch(() => {})
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
              })
        )
      );
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      }, 150);
    };
    waitAndPrint();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Etiquetas QR Code das Máquinas"
      subtitle="6 modelos da referência · logos exclusivas · QR real e dados de cada máquina"
      size="xl"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Coleção de etiquetas">
          <button type="button" aria-pressed={templateGroup === 'reference'} onClick={() => { setTemplateGroup('reference'); setTemplate('ref-1'); }} className={`px-4 py-2 rounded-xl text-xs font-bold ${templateGroup === 'reference' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>Modelos da referência (6)</button>
          <button type="button" aria-pressed={templateGroup === 'legacy'} onClick={() => { setTemplateGroup('legacy'); setTemplate('classic'); }} className={`px-4 py-2 rounded-xl text-xs font-bold ${templateGroup === 'legacy' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>Modelos anteriores (4)</button>
        </div>
        {/* Cada composição da imagem aprovada tem seu próprio modelo. */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
          {TEMPLATES.filter(t => t.id.startsWith('ref-') === (templateGroup === 'reference')).map((t) => {
            const active = template === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTemplate(t.id)}
                className={`text-left rounded-xl border p-2.5 transition relative overflow-hidden ${
                  active
                    ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                {t.id.startsWith('ref-') ? <img src={`/machine-tags/reference-${t.id.slice(4)}.svg`} alt="" className="w-full h-12 object-cover rounded-md border border-slate-100 mb-2" /> : <div className={`h-1 w-full rounded-full bg-gradient-to-r ${t.accent} mb-2`} />}
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900">{t.name}</span>
                  {active && <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">{t.subtitle}</p>
                <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-bold">
                  Vertical + horizontal
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 bg-white">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-slate-700">Orientação da etiqueta</span>
            <div className="flex rounded-lg bg-slate-100 p-1 gap-1" role="group" aria-label="Orientação da etiqueta">
              {([['portrait', 'Vertical'], ['landscape', 'Horizontal']] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={orientation === value} onClick={() => setOrientation(value)} className={`px-4 py-1.5 rounded-md text-xs font-bold ${orientation === value ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:bg-white'}`}>{label}</button>)}
            </div>
          </div>
          <span className="text-xs text-slate-500">{pageSpec.sizeLabel} · QR de {pageSpec.qrSize} × {pageSpec.qrSize} mm</span>
        </div>
        {templateGroup === 'reference' && <p className="text-[11px] text-slate-500">Horizontal mantém a composição da imagem aprovada. Vertical adapta o mesmo modelo ao formato em pé.</p>}
        <p className="text-[11px] text-slate-500">Imprima em A4, escala 100%, sem cabeçalhos/rodapés do navegador e com gráficos de fundo ativados. As linhas tracejadas indicam o corte.</p>

        {/* Barra de Modo de Visualização (1 Etiqueta vs Folha A4) + Ações */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 rounded-xl border border-slate-200 px-3 py-2">
          <div className="inline-flex bg-white border border-slate-200 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setPreviewMode('single')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition ${
                previewMode === 'single'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Visualizar 1 Etiqueta (Zoom)
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('a4')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition ${
                previewMode === 'a4'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Visualizar Folha A4 ({pageSpec.perPage}/folha)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {focusedMachine && (
              <button
                type="button"
                disabled={generating || qrError || !qrMap[focusedMachine.id]}
                onClick={() =>
                  triggerIframePrint([focusedMachine])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 text-xs font-bold transition"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir só {focusedMachine.code}
              </button>
            )}
            <button
              type="button"
              disabled={selectedMachines.length === 0 || generating || qrError}
              onClick={() =>
                triggerIframePrint(selectedMachines)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir Folha A4 ({selectedMachines.length})
            </button>
          </div>
        </div>

        {/* Corpo: Lista de Máquinas + Prévia */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Coluna Esquerda: Seleção de Máquinas */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-2.5 flex flex-col max-h-[460px]">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 text-xs">
              <span className="font-bold text-slate-800">
                Máquinas ({selectedMachines.length}/{state.machines.length})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(state.machines.map((m) => m.id))}
                  className="text-blue-600 hover:underline font-semibold"
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-slate-500 hover:underline"
                >
                  Limpar
                </button>
              </div>
            </div>

            <div className="overflow-y-auto space-y-1 flex-1 pr-1">
              {state.machines.map((m) => {
                const checked = selectedIds.includes(m.id);
                const isFocused = focusedMachine?.id === m.id;
                return (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-xs transition ${
                      isFocused
                        ? 'bg-blue-50 border-blue-300'
                        : checked
                        ? 'bg-slate-50 border-slate-200'
                        : 'bg-white border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleId(m.id)}
                      className="text-blue-600 shrink-0"
                      title="Incluir/remover da impressão"
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextIds = checked ? selectedIds : [...selectedIds, m.id];
                        if (!checked) setSelectedIds(nextIds);
                        const nextMachines = state.machines.filter(x => nextIds.includes(x.id));
                        setFocusedIndex(nextMachines.findIndex(x => x.id === m.id));
                        setPreviewMode('single');
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="font-bold text-slate-900 truncate">
                        {m.code} — {m.name}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {m.sector} · {m.type}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Coluna Direita: Prévia (1 Etiqueta Ampliada ou Grade A4) */}
          <div className="lg:col-span-8 bg-slate-100 rounded-xl border border-slate-200 p-4 flex flex-col items-center justify-center min-h-[460px]">
            {generating ? (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                Gerando QR Codes de alta resolução...
              </div>
            ) : qrError ? (
              <p role="alert" className="text-xs text-red-600">Falha ao gerar QR Codes. Feche e abra esta janela para tentar novamente.</p>
            ) : selectedMachines.length === 0 ? (
              <div className="text-center text-xs text-slate-500">
                <QrCode className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                Selecione pelo menos uma máquina na lista ao lado.
              </div>
            ) : previewMode === 'single' && focusedMachine ? (
              <div className="flex flex-col items-center gap-3 w-full">
                <div className="flex items-center justify-between w-full max-w-md text-xs">
                  <button
                    type="button"
                    disabled={safeIdx <= 0}
                    onClick={() => setFocusedIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 font-semibold text-slate-700"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Anterior
                  </button>
                  <span className="font-bold text-slate-700">
                    {safeIdx + 1} de {selectedMachines.length} — {focusedMachine.code}
                  </span>
                  <button
                    type="button"
                    disabled={safeIdx >= selectedMachines.length - 1}
                    onClick={() =>
                      setFocusedIndex((i) => Math.min(selectedMachines.length - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 font-semibold text-slate-700"
                  >
                    Próxima <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <TagPreview single width={pageSpec.width} height={pageSpec.height} html={buildTagDocument([focusedMachine], qrMap, template, orientation, window.location.origin, true)} />
              </div>
            ) : (
              <div className="w-full space-y-3">
                <div className="flex items-center justify-between text-xs gap-2">
                  <button type="button" disabled={safePage === 0} onClick={() => setPreviewPage(p => p - 1)} className="rounded-lg bg-white border px-3 py-1.5 disabled:opacity-40">Folha anterior</button>
                  <span className="font-bold">Folha {safePage + 1} de {pageCount}</span>
                  <button type="button" disabled={safePage >= pageCount - 1} onClick={() => setPreviewPage(p => p + 1)} className="rounded-lg bg-white border px-3 py-1.5 disabled:opacity-40">Próxima folha</button>
                </div>
                <TagPreview single={false} width={210} height={297} html={buildTagDocument(selectedMachines.slice(safePage * pageSpec.perPage, (safePage + 1) * pageSpec.perPage), qrMap, template, orientation, window.location.origin, false, { page: safePage + 1, total: pageCount })} />
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
