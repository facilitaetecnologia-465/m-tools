import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Tablet,
  ArrowRight,
  Lock,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LoginEntryPage: React.FC = () => {
  const { state, setRole, activeOperatorId, setActiveOperatorId } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<'admin' | 'colaborador'>('admin');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const activeOperators = state.operators.filter((o) => o.status === 'Ativo');
  const [selectedOpId, setSelectedOpId] = useState<string>(
    activeOperatorId || activeOperators[0]?.id || ''
  );

  const handleEnterAdmin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAdminError('');
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ email: adminEmail, password: adminPassword }) });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setAdminError(body.error || 'Não foi possível autenticar.');
        return;
      }
    } catch {
      setAdminError('Servidor de autenticação indisponível.');
      return;
    }
    setRole('admin');
    window.location.assign('/admin');
  };

  const handleEnterColaborador = (opId?: string) => {
    const targetId = opId || selectedOpId || activeOperators[0]?.id;
    if (targetId) setActiveOperatorId(targetId);
    setRole('operator');
    navigate('/colaborador');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#07111f] via-[#0b192c] to-blue-950 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden">
        {/* Topo com Logo Oficial */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-5 flex flex-col items-center text-center gap-2">
          <img
            src="/logo-mandre.png"
            alt="M.André Tools Ferramentaria"
            className="h-14 sm:h-16 w-auto object-contain"
          />
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Sistema Integrado de Gestão Industrial — Selecione seu ambiente de acesso
          </p>
        </div>

        {/* Seletor de Perfil */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2.5 bg-slate-100 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => setMode('admin')}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                mode === 'admin'
                  ? 'bg-[#0b192c] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <span>Administração (/admin)</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('colaborador')}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                mode === 'colaborador'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Tablet className="w-4 h-4" />
              <span>Colaborador (/colaborador)</span>
            </button>
          </div>

          {/* MODO ADMINISTRADOR */}
          {mode === 'admin' && (
            <form onSubmit={handleEnterAdmin} className="space-y-4">
              {Boolean((location.state as { adminRequired?: boolean } | null)?.adminRequired) && <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900">A área administrativa exige autenticação.</div>}
              <div className="rounded-2xl bg-blue-50/70 border border-blue-200 p-4 flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0b192c] text-sky-400 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="text-xs sm:text-sm">
                  <div className="font-extrabold text-slate-900">
                    Painel Administrativo e Gerencial
                  </div>
                  <p className="text-slate-600 mt-0.5">
                    Acesso completo a Dashboard, Ordens de Serviço (Kanban), Apontamentos,
                    Financeiro, Estoque, RH / Espelho de Ponto, Relatórios e Cadastros.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Usuário administrador
                  </label>
                  <input
                    type="text"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    autoComplete="username"
                    placeholder="admin"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Senha</label>
                  <input type="password" required value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} autoComplete="current-password" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800" />
                </div>
              </div>

              {adminError && <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{adminError}</p>}

              <button
                type="submit"
                className="w-full py-3.5 px-6 rounded-2xl bg-[#0b192c] hover:bg-blue-700 text-white font-extrabold text-sm sm:text-base shadow-md inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Entrar no Painel Administrativo</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          )}

          {/* MODO COLABORADOR (TABLET & MOBILE) */}
          {mode === 'colaborador' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-blue-600" />
                  Toque no seu nome para iniciar o turno
                </div>
                <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                  Otimizado p/ Tablet e Celular
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {activeOperators.map((op) => {
                  const selected = selectedOpId === op.id;
                  const initials = op.name
                    .split(' ')
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join('');
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => {
                        setSelectedOpId(op.id);
                        handleEnterColaborador(op.id);
                      }}
                      className={`text-left p-3 rounded-2xl border-2 transition-all flex items-center gap-3 active:scale-[0.98] ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:border-blue-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-gradient-to-br from-[#0b192c] to-blue-700 text-white flex items-center justify-center text-sm font-extrabold shrink-0 border border-slate-200">
                        {op.imageUrl ? (
                          <img src={op.imageUrl} alt={op.name} className="w-full h-full object-cover" />
                        ) : (
                          initials
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {op.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{op.role}</div>
                        <div className="text-[10px] font-mono-num font-bold text-blue-700 mt-0.5">
                          {op.badge}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé discreto */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Wrench className="w-3.5 h-3.5 text-blue-700" />
            M.André Tools — Ferramentaria
          </span>
          <span className="font-mono-num">Rotas diretas: /admin • /colaborador</span>
        </div>
      </div>
    </div>
  );
};
