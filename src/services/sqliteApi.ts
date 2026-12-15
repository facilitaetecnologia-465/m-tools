import { AppState } from '../types';

export interface SqliteHealthInfo {
  ok: boolean;
  engine: string;
  dbPath: string;
  counts: {
    operators: number;
    workShifts: number;
    timesheetRecords: number;
  };
}

export async function checkSqliteHealth(): Promise<SqliteHealthInfo | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    return (await res.json()) as SqliteHealthInfo;
  } catch {
    return null;
  }
}

export async function fetchSqliteState(role: 'admin' | 'operator' = 'admin'): Promise<{
  reachable: boolean;
  initialized: boolean;
  state: Partial<AppState> | null;
}> {
  try {
    const res = await fetch(role === 'operator' ? '/api/operator-state' : '/api/state');
    if (!res.ok) return { reachable: false, initialized: false, state: null };
    const data = (await res.json()) as { initialized: boolean; state: Partial<AppState> | null };
    return {
      reachable: true,
      initialized: Boolean(data.initialized && data.state),
      state: data.state || null,
    };
  } catch {
    return { reachable: false, initialized: false, state: null };
  }
}

export async function saveSqliteState(state: AppState, role: 'admin' | 'operator' = 'admin'): Promise<boolean> {
  try {
    const res = await fetch(role === 'operator' ? '/api/operator-state' : '/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface AdminUserAccount {
  id: string;
  email: string;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function fetchAdminUsers(): Promise<{
  users: AdminUserAccount[];
  currentEmail: string | null;
  envAdminEmail: string | null;
}> {
  const res = await fetch('/api/admin/users', { credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao carregar usuários');
  return {
    users: Array.isArray(data.users) ? data.users : [],
    currentEmail: data.currentEmail || null,
    envAdminEmail: data.envAdminEmail || null,
  };
}

export async function createAdminUserApi(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AdminUserAccount> {
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao criar usuário');
  return data.user as AdminUserAccount;
}

export async function updateAdminUserApi(
  id: string,
  payload: { name: string; email: string; active: boolean; password?: string }
): Promise<AdminUserAccount> {
  const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao atualizar usuário');
  return data.user as AdminUserAccount;
}

export async function deleteAdminUserApi(id: string): Promise<void> {
  const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erro ao excluir usuário');
}
