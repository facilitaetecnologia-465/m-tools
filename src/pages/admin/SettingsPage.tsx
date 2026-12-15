import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { useApp, DataResetScope } from '../../context/AppContext';
import {
  AdminUserAccount,
  createAdminUserApi,
  deleteAdminUserApi,
  fetchAdminUsers,
  updateAdminUserApi,
} from '../../services/sqliteApi';
import { Modal } from '../../components/ui/Modal';

const scopes: Array<{ key: DataResetScope; title: string; description: string; danger?: boolean }> = [
  { key: 'workOrders', title: 'Ordens de Serviço e apontamentos', description: 'Remove todas as OS, operações e horas apontadas.' },
  { key: 'financial', title: 'Financeiro', description: 'Remove lançamentos, contas e movimentações financeiras.' },
  { key: 'inventory', title: 'Estoque e insumos', description: 'Remove itens, saldos e movimentações de estoque.' },
  { key: 'hr', title: 'RH / Ponto', description: 'Remove colaboradores, turnos e registros de ponto.' },
  { key: 'catalogs', title: 'Cadastros de apoio', description: 'Remove clientes, máquinas, operações, fornecedores e setores.' },
  { key: 'all', title: 'Limpar todos os dados', description: 'Apaga todos os dados operacionais para iniciar uma base real.', danger: true },
];

export const SettingsPage: React.FC = () => {
  const { clearDataScope, exportBackupJson, addToast } = useApp();

  const [users, setUsers] = useState<AdminUserAccount[]>([]);
  const [currentEmail, setCurrentEmail] = useState<string | null>(null);
  const [envAdminEmail, setEnvAdminEmail] = useState<string | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [usersError, setUsersError] = useState('');

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserAccount | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [savingUser, setSavingUser] = useState(false);
  const [formError, setFormError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setUsersError('');
    try {
      const data = await fetchAdminUsers();
      setUsers(data.users);
      setCurrentEmail(data.currentEmail);
      setEnvAdminEmail(data.envAdminEmail);
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : 'Erro ao carregar usuários');
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormActive(true);
    setFormError('');
    setUserModalOpen(true);
  };

  const openEditModal = (user: AdminUserAccount) => {
    setEditingUser(user);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormPassword('');
    setFormActive(user.active);
    setFormError('');
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSavingUser(true);
    try {
      if (editingUser) {
        await updateAdminUserApi(editingUser.id, {
          name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          active: formActive,
          password: formPassword || undefined,
        });
        addToast({ type: 'success', title: 'Usuário atualizado com sucesso' });
      } else {
        await createAdminUserApi({
          name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          password: formPassword,
        });
        addToast({
          type: 'success',
          title: 'Usuário cadastrado',
          description: `${formName.trim()} já pode acessar o painel administrativo.`,
        });
      }
      setUserModalOpen(false);
      await loadUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar usuário');
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleActive = async (user: AdminUserAccount) => {
    try {
      await updateAdminUserApi(user.id, {
        name: user.name,
        email: user.email,
        active: !user.active,
      });
      addToast({
        type: 'info',
        title: !user.active ? 'Usuário ativado' : 'Usuário desativado',
      });
      await loadUsers();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Erro ao atualizar status',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteUser = async (user: AdminUserAccount) => {
    if (!window.confirm(`Tem certeza que deseja excluir o usuário "${user.name}" (${user.email})?`)) {
      return;
    }
    try {
      await deleteAdminUserApi(user.id);
      addToast({ type: 'info', title: 'Usuário excluído' });
      await loadUsers();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Não foi possível excluir',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const confirmReset = (scope: DataResetScope, title: string) => {
    const phrase =
      scope === 'all'
        ? window.prompt(`Digite LIMPAR para confirmar: ${title}`)
        : window.confirm(`Tem certeza que deseja ${title.toLowerCase()}? Esta ação não pode ser desfeita.`)
        ? 'LIMPAR'
        : null;
    if (phrase === 'LIMPAR') clearDataScope(scope);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Gestão de Usuários do Sistema */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-extrabold text-slate-900">Usuários do Sistema (Acesso Admin)</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Cadastre outras pessoas para acessar e gerenciar o painel administrativo com e-mail e senha próprios.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Novo Usuário
          </button>
        </div>

        <div className="p-5 space-y-3">
          {usersError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {usersError}
            </div>
          )}

          {envAdminEmail && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-blue-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Administrador Principal</p>
                  <p className="text-xs text-slate-600 truncate">{envAdminEmail}</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold shrink-0">
                Conta Master
              </span>
            </div>
          )}

          {loadingUsers ? (
            <p className="text-sm text-slate-400 py-4 text-center">Carregando usuários...</p>
          ) : users.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-700">Nenhum usuário adicional cadastrado</p>
              <p className="text-xs text-slate-500">
                Clique em <strong>Novo Usuário</strong> para liberar acesso administrativo para outra pessoa.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {users.map((user) => {
                const isSelf =
                  currentEmail && user.email.toLowerCase() === currentEmail.toLowerCase();
                return (
                  <div
                    key={user.id}
                    className="px-4 py-3 bg-white flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                          user.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {user.name
                          .split(' ')
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join('')
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                              Você
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              user.active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {user.active ? 'Ativo' : 'Inativo'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(user)}
                        disabled={Boolean(isSelf)}
                        title={user.active ? 'Desativar acesso' : 'Ativar acesso'}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        {user.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        {user.active ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(user)}
                        title="Editar usuário ou redefinir senha"
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(user)}
                        disabled={Boolean(isSelf)}
                        title="Excluir usuário"
                        className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Configurações e Dados */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
          <Database className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Configurações e dados</h2>
          <p className="text-sm text-slate-500 mt-1">
            Prepare a base para a operação real. Cada limpeza é independente e salva no Neon.
          </p>
        </div>
        <button
          onClick={exportBackupJson}
          className="ml-auto inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <Download className="w-4 h-4" /> Exportar backup
        </button>
      </div>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex gap-3 text-sm text-amber-900">
        <AlertTriangle className="w-5 h-5 shrink-0" />
        <p>Faça um backup antes de limpar. A exclusão remove os registros do sistema e não pode ser desfeita.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {scopes.map((item) => (
          <div
            key={item.key}
            className={`bg-white rounded-2xl border p-4 flex items-center gap-3 ${
              item.danger ? 'border-rose-300 md:col-span-2' : 'border-slate-200'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                item.danger ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Trash2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-sm text-slate-900">{item.title}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
            </div>
            <button
              onClick={() => confirmReset(item.key, item.title)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ${
                item.danger
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Limpar
            </button>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400">
        Acesso restrito ao administrador. Registros de autenticação não são apagados.
      </p>

      {/* Modal Criar / Editar Usuário */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? 'Editar Usuário Administrativo' : 'Novo Usuário Administrativo'}
        subtitle={
          editingUser
            ? 'Altere os dados ou informe uma nova senha para redefinir o acesso.'
            : 'Este usuário poderá entrar no painel administrativo com o e-mail e senha cadastrados.'
        }
        size="sm"
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nome completo *</label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Ex: Maria Silva"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">E-mail de acesso *</label>
            <input
              type="email"
              required
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="nome@empresa.com.br"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {editingUser ? 'Nova senha (deixe em branco para manter)' : 'Senha * (mínimo 6 caracteres)'}
            </label>
            <input
              type="password"
              required={!editingUser}
              minLength={editingUser ? undefined : 6}
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              placeholder={editingUser ? '••••••••' : 'Digite uma senha segura'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {editingUser && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formActive}
                onChange={(e) => setFormActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Usuário ativo (pode fazer login)
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold disabled:opacity-50"
            >
              {savingUser ? 'Salvando...' : editingUser ? 'Salvar alterações' : 'Cadastrar usuário'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
