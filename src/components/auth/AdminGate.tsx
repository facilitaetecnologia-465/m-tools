import React, { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';

export const AdminGate: React.FC = () => {
  const [status, setStatus] = useState<'loading' | 'ok' | 'denied'>('loading');
  useEffect(() => {
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setStatus(data?.authenticated && data.role === 'admin' ? 'ok' : 'denied'))
      .catch(() => setStatus('denied'));
  }, []);
  if (status === 'loading') return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Verificando acesso...</div>;
  if (status === 'denied') return <Navigate to="/" replace state={{ adminRequired: true }} />;
  return <Outlet />;
};
