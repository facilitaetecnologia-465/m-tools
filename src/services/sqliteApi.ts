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
