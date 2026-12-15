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
  await db`
    CREATE TABLE IF NOT EXISTS app_attachments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
}

export async function saveNeonAttachment({ id, name, mimeType, data }) {
  if (!neonEnabled()) return false;
  await client()`
    INSERT INTO app_attachments (id, name, mime_type, size, data)
    VALUES (${id}, ${name}, ${mimeType}, ${data.length}, ${data})
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, mime_type = EXCLUDED.mime_type, size = EXCLUDED.size, data = EXCLUDED.data
  `;
  return true;
}

export async function readNeonAttachment(id) {
  if (!neonEnabled()) return null;
  const rows = await client()`SELECT id, name, mime_type, size, data, created_at FROM app_attachments WHERE id = ${id}`;
  return rows[0] || null;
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

export async function listNeonAdminUsers() {
  if (!neonEnabled()) return [];
  const rows = await client()`
    SELECT id, email, name, active, created_at, updated_at
    FROM admin_users
    ORDER BY created_at ASC
  `;
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    name: r.name,
    active: Boolean(r.active),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function findNeonAdminUserByEmail(email) {
  if (!neonEnabled()) return null;
  const rows = await client()`
    SELECT id, email, password_hash, name, active, created_at, updated_at
    FROM admin_users
    WHERE lower(email) = lower(${email})
    LIMIT 1
  `;
  return rows[0] || null;
}

export async function createNeonAdminUser({ email, passwordHash, name }) {
  const rows = await client()`
    INSERT INTO admin_users (email, password_hash, name, active)
    VALUES (${email}, ${passwordHash}, ${name}, true)
    RETURNING id, email, name, active, created_at, updated_at
  `;
  const r = rows[0];
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    active: Boolean(r.active),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function updateNeonAdminUser(id, { email, name, active, passwordHash }) {
  const rows = passwordHash
    ? await client()`
        UPDATE admin_users
        SET email = ${email}, name = ${name}, active = ${active}, password_hash = ${passwordHash}, updated_at = now()
        WHERE id = ${id}
        RETURNING id, email, name, active, created_at, updated_at
      `
    : await client()`
        UPDATE admin_users
        SET email = ${email}, name = ${name}, active = ${active}, updated_at = now()
        WHERE id = ${id}
        RETURNING id, email, name, active, created_at, updated_at
      `;
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    active: Boolean(r.active),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function deleteNeonAdminUser(id) {
  const rows = await client()`
    DELETE FROM admin_users WHERE id = ${id} RETURNING id
  `;
  return rows.length > 0;
}
