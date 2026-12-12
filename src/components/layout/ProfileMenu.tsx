import React, { useEffect, useId, useRef, useState } from 'react';
import { LogOut, Tablet } from 'lucide-react';

interface ProfileMenuProps {
  onSwitchToOperator: () => void;
  onLogout: () => void;
}

export const ProfileMenu: React.FC<ProfileMenuProps> = ({ onSwitchToOperator, onLogout }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Perfil do usuário"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(value => !value)}
        className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-sky-400 text-white flex items-center justify-center text-[11px] font-extrabold shadow-sm ring-2 ring-white hover:ring-sky-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition"
      >
        RM
      </button>

      {open && (
        <section id={panelId} aria-label="Opções do perfil" className="absolute right-0 top-full mt-3 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/15 z-50 overflow-hidden text-left">
          <div className="p-4 border-b border-slate-100 bg-slate-50/80">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Meu perfil</p>
            <p className="text-sm font-extrabold text-slate-900">Ricardo Mandre</p>
            <p className="text-xs text-slate-500 mt-0.5">Gestão &amp; Engenharia</p>
            <span className="inline-flex mt-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">Administrador</span>
          </div>
          <div className="p-1.5 space-y-1">
            <button type="button" onClick={() => { setOpen(false); onSwitchToOperator(); }} className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-sky-50 hover:text-blue-700 focus-visible:outline-blue-600">
              <Tablet className="w-4 h-4 text-blue-500" />
              Modo Colaborador
            </button>
            <button type="button" onClick={() => { setOpen(false); onLogout(); }} className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 focus-visible:outline-rose-600">
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
