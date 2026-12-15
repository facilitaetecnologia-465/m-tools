import React, { useEffect, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  applyAppUpdateAndClearCache,
  checkForAppUpdate,
  CURRENT_APP_VERSION,
} from '../../services/appUpdate';

interface UpdateAppButtonProps {
  compact?: boolean;
}

export const UpdateAppButton: React.FC<UpdateAppButtonProps> = ({ compact = false }) => {
  const { addToast } = useApp();
  const [hasUpdate, setHasUpdate] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;
    const runCheck = async () => {
      const result = await checkForAppUpdate();
      if (!active) return;
      setHasUpdate(result.hasUpdate);
      setRemoteVersion(result.remoteVersion);
    };

    runCheck();
    const interval = window.setInterval(runCheck, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const handleClick = async () => {
    if (checking || updating) return;
    setChecking(true);
    try {
      const result = await checkForAppUpdate();
      setHasUpdate(result.hasUpdate);
      setRemoteVersion(result.remoteVersion);

      if (result.hasUpdate) {
        setUpdating(true);
        addToast({
          type: 'info',
          title: 'Atualizando sistema...',
          description: `Limpando cache antigo (${result.currentVersion}) e carregando versão ${result.remoteVersion || 'mais recente'}.`,
        });
        await applyAppUpdateAndClearCache();
        return;
      }

      // Mesmo se a versão já bater, permite forçar limpeza de cache/SW se o usuário quiser
      const force = window.confirm(
        `Você já está na versão mais recente (${result.currentVersion}).\n\nDeseja limpar o cache do Service Worker e recarregar mesmo assim?`
      );
      if (force) {
        setUpdating(true);
        await applyAppUpdateAndClearCache();
      } else {
        addToast({
          type: 'success',
          title: 'Sistema atualizado',
          description: `Versão atual: ${result.currentVersion}`,
        });
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={checking || updating}
      title={
        hasUpdate
          ? `Nova versão disponível (${remoteVersion || 'nova'}). Clique para limpar o cache e atualizar.`
          : `Versão atual: ${CURRENT_APP_VERSION}. Clique para verificar atualizações e limpar cache.`
      }
      className={`inline-flex items-center gap-1.5 rounded-xl border text-xs font-bold transition-all shrink-0 ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2'
      } ${
        hasUpdate
          ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white shadow-sm animate-pulse'
          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
      } disabled:opacity-60`}
    >
      {hasUpdate ? (
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${checking || updating ? 'animate-spin' : ''}`} />
      )}
      <span className={compact ? 'hidden sm:inline' : ''}>
        {updating
          ? 'Atualizando...'
          : checking
          ? 'Verificando...'
          : hasUpdate
          ? 'Atualizar'
          : 'Atualizar'}
      </span>
      {hasUpdate && (
        <span className="w-2 h-2 rounded-full bg-white shrink-0" aria-hidden="true" />
      )}
    </button>
  );
};
