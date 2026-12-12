import React from 'react';
import { AlertTriangle, Database, Download, RotateCcw, Trash2 } from 'lucide-react';
import { useApp, DataResetScope } from '../../context/AppContext';

const scopes: Array<{ key: DataResetScope; title: string; description: string; danger?: boolean }> = [
  { key: 'workOrders', title: 'Ordens de Serviço e apontamentos', description: 'Remove todas as OS, operações e horas apontadas.' },
  { key: 'financial', title: 'Financeiro', description: 'Remove lançamentos, contas e movimentações financeiras.' },
  { key: 'inventory', title: 'Estoque e insumos', description: 'Remove itens, saldos e movimentações de estoque.' },
  { key: 'hr', title: 'RH / Ponto', description: 'Remove colaboradores, turnos e registros de ponto.' },
  { key: 'catalogs', title: 'Cadastros de apoio', description: 'Remove clientes, máquinas, operações, fornecedores e setores.' },
  { key: 'all', title: 'Limpar todos os dados', description: 'Apaga todos os dados operacionais para iniciar uma base real.', danger: true },
];

export const SettingsPage: React.FC = () => {
  const { state, clearDataScope, exportBackupJson } = useApp();
  const confirmReset = (scope: DataResetScope, title: string) => {
    const phrase = scope === 'all' ? window.prompt(`Digite LIMPAR para confirmar: ${title}`) : window.confirm(`Tem certeza que deseja ${title.toLowerCase()}? Esta ação não pode ser desfeita.`) ? 'LIMPAR' : null;
    if (phrase === 'LIMPAR') clearDataScope(scope);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center"><Database className="w-5 h-5" /></div>
        <div><h1 className="text-xl font-extrabold text-slate-900">Configurações e dados</h1><p className="text-sm text-slate-500 mt-1">Prepare a base para a operação real. Cada limpeza é independente e salva no Neon.</p></div>
        <button onClick={exportBackupJson} className="ml-auto inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"><Download className="w-4 h-4" /> Exportar backup</button>
      </div>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex gap-3 text-sm text-amber-900"><AlertTriangle className="w-5 h-5 shrink-0" /><p>Faça um backup antes de limpar. A exclusão remove os registros do sistema e não pode ser desfeita.</p></div>
      <div className="grid gap-3 md:grid-cols-2">
        {scopes.map((item) => (
          <div key={item.key} className={`bg-white rounded-2xl border p-4 flex items-center gap-3 ${item.danger ? 'border-rose-300 md:col-span-2' : 'border-slate-200'}`}>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.danger ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'}`}><Trash2 className="w-4 h-4" /></div>
            <div className="min-w-0 flex-1"><h2 className="font-bold text-sm text-slate-900">{item.title}</h2><p className="text-xs text-slate-500 mt-0.5">{item.description}</p></div>
            <button onClick={() => confirmReset(item.key, item.title)} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ${item.danger ? 'bg-rose-600 text-white hover:bg-rose-700' : 'border border-slate-200 text-slate-700 hover:bg-slate-50'}`}><RotateCcw className="w-3.5 h-3.5" /> Limpar</button>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400">Acesso restrito ao administrador. Registros de autenticação não são apagados.</p>
    </div>
  );
};
