import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, AlertCircle, QrCode } from 'lucide-react';
import { Modal } from '../ui/Modal';

interface QRScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScanSuccess: (decodedText: string) => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  open,
  onClose,
  onScanSuccess,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerId = 'mandre-qr-reader';

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    setErrorMsg(null);

    const startScanner = async () => {
      try {
        // Aguarda o container estar montado no DOM
        await new Promise((r) => setTimeout(r, 120));
        if (!mounted || !document.getElementById(containerId)) return;

        const scanner = new Html5Qrcode(containerId);
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 230, height: 230 } },
          (decodedText) => {
            if (!mounted) return;
            if (scannerRef.current !== scanner) return;
            scannerRef.current = null;
            Promise.resolve(scanner
              .stop()
              .catch(() => undefined))
              .finally(() => {
                onScanSuccess(decodedText);
                onClose();
              });
          },
          () => {
            // Ignora frames sem QR
          }
        );
      } catch {
        if (mounted) {
          setErrorMsg(
            'Câmera não disponível ou permissão negada neste dispositivo. Você pode digitar o código da máquina abaixo (ex.: CNC-01) ou selecionar no card.'
          );
        }
      }
    };

    startScanner();

    return () => {
      mounted = false;
      const sc = scannerRef.current;
      scannerRef.current = null;
      if (sc) {
        sc.stop()
          .then(() => sc.clear())
          .catch(() => undefined);
      }
    };
  }, [open, onClose, onScanSuccess]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onScanSuccess(manualCode.trim());
    setManualCode('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Escanear QR Code"
      subtitle="Leia a etiqueta da máquina ou a ficha da OS."
      size="md"
    >
      <div className="space-y-4">
        <div className="rounded-2xl overflow-hidden bg-slate-950 border-2 border-blue-500/40 min-h-[250px] flex items-center justify-center relative">
          <div id={containerId} className="w-full" />
          {errorMsg && (
            <div className="absolute inset-0 bg-slate-900/95 p-6 flex flex-col items-center justify-center text-center gap-2 text-white">
              <AlertCircle className="w-8 h-8 text-amber-400" />
              <p className="text-xs sm:text-sm text-slate-200 max-w-sm">{errorMsg}</p>
            </div>
          )}
        </div>

        {/* Entrada manual / leitor de código de barras USB */}
        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5 text-blue-600" />
            Código da máquina ou link do QR (opcional):
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="CNC-01 ou link do QR..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-num uppercase"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              Abrir
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
