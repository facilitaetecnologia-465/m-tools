import { neon } from '@neondatabase/serverless';

let sql;

export function neonEnabled() {
  return Boolean(process.env.DATABASE_URL);
}

function client() {
  if (!sql) sql = neon(process.env.DATABASE_URL);
  return sql;
}

export async function ensureNeonSchema() {
  if (!neonEnabled()) return;
  const db = client();
  await db`CREATE EXTENSION IF NOT EXISTS pgcrypto`;
  await db`
    CREATE TABLE IF NOT EXISTS app_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      state JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await db`
    CREATE TABLE IF NOT EXISTS admin_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT 'Administrador',
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
}

export async function readNeonState() {
  if (!neonEnabled()) return null;
  const rows = await client()`SELECT state FROM app_state WHERE id = 1`;
  return rows[0]?.state || null;
}

export async function saveNeonState(state) {
  if (!neonEnabled()) return false;
  await client()`
    INSERT INTO app_state (id, state, updated_at)
    VALUES (1, ${JSON.stringify(state)}::jsonb, now())
    ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, updated_at = now()
  `;
  return true;
}
