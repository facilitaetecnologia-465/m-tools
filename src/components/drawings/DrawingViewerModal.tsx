import React, { useEffect, useState } from 'react';
import {
  Download,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  Minimize2,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { AttachmentMeta } from '../../types';
import { downloadAttachment, getAttachmentRecord } from '../../services/attachmentDb';
import { formatFileSize } from '../../utils/format';

interface DrawingViewerModalProps {
  attachment: AttachmentMeta | null;
  onClose: () => void;
  title?: string;
}

export const DrawingViewerModal: React.FC<DrawingViewerModalProps> = ({
  attachment,
  onClose,
  title,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!attachment) return;
    let activeUrl: string | null = null;
    setLoading(true);
    setError(null);
    setZoom(1);
    setRotation(0);

    getAttachmentRecord(attachment.id)
      .then((rec) => {
        if (!rec) {
          setError('Este desenho ainda não está sincronizado no armazenamento central. Reanexe-o pela área administrativa.');
          return;
        }
        activeUrl = URL.createObjectURL(rec.blob);
        setObjectUrl(activeUrl);
        setMimeType(rec.mimeType || attachment.mimeType);
      })
      .catch(() => {
        setError('Não foi possível carregar o desenho técnico.');
      })
      .finally(() => setLoading(false));

    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl);
      setObjectUrl(null);
    };
  }, [attachment]);

  if (!attachment) return null;

  const isPdf = mimeType.includes('pdf') || attachment.name.toLowerCase().endsWith('.pdf');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-2 sm:p-4 no-print">
      <div
        className={`bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden transition-all ${
          fullscreen ? 'w-full h-full max-w-none max-h-none' : 'w-full max-w-6xl h-[88vh]'
        }`}
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#0f172a] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">
                {title || attachment.name}
              </h3>
              <p className="text-xs text-slate-300 truncate">
                {attachment.name} • {formatFileSize(attachment.size)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {!isPdf && (
              <>
                <button
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  title="Reduzir zoom"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono-num px-2 text-slate-200 min-w-[48px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  title="Aumentar zoom"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  title="Rotacionar 90°"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              onClick={() => setFullscreen((f) => !f)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              title={fullscreen ? 'Sair de tela cheia' : 'Tela cheia'}
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              onClick={() => downloadAttachment(attachment.id, attachment.name)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              Baixar Original
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white transition-colors"
              aria-label="Fechar visualizador"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-4">
          {loading && (
            <div className="text-sm font-medium text-slate-500">Carregando desenho técnico...</div>
          )}
          {!loading && error && (
            <div className="flex flex-col items-center gap-2 text-center max-w-md bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
              <AlertCircle className="w-8 h-8 text-amber-500" />
              <p className="text-sm font-semibold text-slate-800">{error}</p>
            </div>
          )}
          {!loading && !error && objectUrl && isPdf && (
            <iframe
              src={objectUrl}
              title={attachment.name}
              className="w-full h-full rounded-lg border border-slate-300 bg-white"
            />
          )}
          {!loading && !error && objectUrl && !isPdf && (
            <div className="overflow-auto max-w-full max-h-full flex items-center justify-center p-2">
              <img
                src={objectUrl}
                alt={attachment.name}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: 'center center',
                }}
                className="max-w-full max-h-[74vh] object-contain shadow-lg bg-white rounded-lg border border-slate-300 transition-transform duration-200"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
