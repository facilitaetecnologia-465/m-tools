export const CURRENT_APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

export interface AppUpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  remoteVersion: string | null;
  swVersion: string | null;
}

export function registerAppServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return; // Em dev, o Vite HMR já gerencia atualizações

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch((err) => {
        console.warn('[SW] Falha ao registrar Service Worker:', err);
      });
  });
}

async function getActiveServiceWorkerVersion(): Promise<string | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const worker = reg?.active || navigator.serviceWorker.controller;
    if (!worker) return null;

    return await new Promise<string | null>((resolve) => {
      const channel = new MessageChannel();
      const timeout = window.setTimeout(() => resolve(null), 1200);
      channel.port1.onmessage = (event) => {
        window.clearTimeout(timeout);
        resolve(typeof event.data?.version === 'string' ? event.data.version : null);
      };
      worker.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
    });
  } catch {
    return null;
  }
}

export async function checkForAppUpdate(): Promise<AppUpdateCheckResult> {
  let remoteVersion: string | null = null;
  let swHasWaiting = false;

  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (res.ok) {
      const data = (await res.json()) as { version?: string };
      if (typeof data.version === 'string' && data.version.trim()) {
        remoteVersion = data.version.trim();
      }
    }
  } catch {
    // Offline ou sem resposta
  }

  const swVersion = await getActiveServiceWorkerVersion();

  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        await reg.update().catch(() => {});
        if (reg.waiting || reg.installing) {
          swHasWaiting = true;
        }
      }
    } catch {
      // ignora
    }
  }

  const versionChanged = Boolean(remoteVersion && remoteVersion !== CURRENT_APP_VERSION);
  const swVersionChanged = Boolean(remoteVersion && swVersion && remoteVersion !== swVersion);

  return {
    hasUpdate: versionChanged || swVersionChanged || swHasWaiting,
    currentVersion: CURRENT_APP_VERSION,
    remoteVersion,
    swVersion,
  };
}

export async function applyAppUpdateAndClearCache(): Promise<void> {
  if (typeof window === 'undefined') return;

  // 1. Pede ao Service Worker para limpar caches e assumir imediatamente, depois desregistra todos os SWs antigos
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        reg.active?.postMessage({ type: 'CLEAR_ALL_CACHES' });
        reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
        await reg.unregister();
      }
    } catch {
      // ignora
    }
  }

  // 2. Apaga todos os caches do Cache Storage do navegador
  if ('caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    } catch {
      // ignora
    }
  }

  // 3. Recarrega a aplicação buscando os arquivos novos do servidor
  const url = new URL(window.location.href);
  url.searchParams.set('_v', String(Date.now()));
  window.location.replace(url.toString());
}
