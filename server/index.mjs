import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  ensureNeonSchema,
  neonEnabled,
  readNeonState,
  saveNeonState,
  readNeonAttachment,
  saveNeonAttachment,
  listNeonAdminUsers,
  findNeonAdminUserByEmail,
  createNeonAdminUser,
  updateNeonAdminUser,
  deleteNeonAdminUser,
} from './neonStore.mjs';
import { clearSession, createSession, getSession, hashPassword, requireAdmin, verifyPassword } from './auth.mjs';

try {
  loadEnvFile('.env.local');
} catch {
  try { loadEnvFile('.env'); } catch { /* ambiente de produção injeta as variáveis diretamente */ }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'mandre.sqlite');
const PORT = Number(process.env.API_PORT || 3001);

const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();

let sqliteDb = null;

async function getSqliteDb() {
  if (sqliteDb) return sqliteDb;
  const { DatabaseSync } = await import('node:sqlite');
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  // Tabelas relacionais principais (RH & Ponto normalizados + módulos ERP)
  db.exec(`
    CREATE TABLE IF NOT EXISTS work_shifts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      start_time TEXT NOT NULL,
      lunch_start TEXT,
      lunch_end TEXT,
      end_time TEXT NOT NULL,
      daily_hours REAL NOT NULL,
      tolerance_minutes INTEGER NOT NULL DEFAULT 10,
      work_days_json TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT 'blue',
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS operators (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      badge TEXT NOT NULL,
      timeclock_id TEXT,
      role TEXT NOT NULL,
      sector TEXT,
      shift_id TEXT,
      contract_type TEXT,
      admission_date TEXT,
      phone TEXT,
      hourly_rate REAL NOT NULL DEFAULT 88,
      salary_hourly_rate REAL,
      overtime_percentage REAL,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'Ativo'
    );

    CREATE TABLE IF NOT EXISTS timesheet_records (
      id TEXT PRIMARY KEY,
      badge TEXT NOT NULL,
      timeclock_id TEXT,
      employee_name TEXT NOT NULL,
      date TEXT NOT NULL,
      clock_in TEXT,
      clock_out TEXT,
      punches_json TEXT,
      lunch_minutes INTEGER,
      worked_hours REAL NOT NULL DEFAULT 0,
      overtime_hours REAL NOT NULL DEFAULT 0,
      late_minutes INTEGER DEFAULT 0,
      absence INTEGER NOT NULL DEFAULT 0,
      inconsistent INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      source TEXT DEFAULT 'txt'
    );

    CREATE INDEX IF NOT EXISTS idx_timesheet_badge_date ON timesheet_records(badge, date);
    CREATE INDEX IF NOT EXISTS idx_timesheet_date ON timesheet_records(date);

    CREATE TABLE IF NOT EXISTS ignored_timeclock_ids (
      timeclock_id TEXT PRIMARY KEY
    );

    CREATE TABLE IF NOT EXISTS app_modules (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT 'Administrador',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  sqliteDb = db;
  return db;
}

async function readFullStateFromSqlite() {
  const db = await getSqliteDb();
  const initializedRow = db
    .prepare(`SELECT value_json FROM app_modules WHERE key = 'initialized'`)
    .get();
  if (!initializedRow) {
    return null;
  }

  const moduleRows = db.prepare(`SELECT key, value_json FROM app_modules`).all();
  const modules = {};
  for (const row of moduleRows) {
    if (row.key === 'initialized') continue;
    try {
      modules[row.key] = JSON.parse(row.value_json);
    } catch {
      // ignora JSON inválido
    }
  }

  const workShifts = db
    .prepare(`SELECT * FROM work_shifts`)
    .all()
    .map((r) => ({
      id: r.id,
      name: r.name,
      startTime: r.start_time,
      lunchStart: r.lunch_start || '',
      lunchEnd: r.lunch_end || '',
      endTime: r.end_time,
      dailyHours: r.daily_hours,
      toleranceMinutes: r.tolerance_minutes,
      workDays: JSON.parse(r.work_days_json || '[1,2,3,4,5]'),
      color: r.color || 'blue',
      notes: r.notes || undefined,
    }));

  const operators = db
    .prepare(`SELECT * FROM operators`)
    .all()
    .map((r) => ({
      id: r.id,
      name: r.name,
      badge: r.badge,
      timeclockId: r.timeclock_id || undefined,
      role: r.role,
      sector: r.sector || undefined,
      shiftId: r.shift_id || undefined,
      contractType: r.contract_type || undefined,
      admissionDate: r.admission_date || undefined,
      phone: r.phone || undefined,
      hourlyRate: r.hourly_rate,
      salaryHourlyRate: r.salary_hourly_rate ?? undefined,
      overtimePercentage: r.overtime_percentage ?? undefined,
      imageUrl: r.image_url || undefined,
      status: r.status || 'Ativo',
    }));

  const timesheetRecords = db
    .prepare(`SELECT * FROM timesheet_records ORDER BY date DESC`)
    .all()
    .map((r) => ({
      id: r.id,
      badge: r.badge,
      timeclockId: r.timeclock_id || undefined,
      employeeName: r.employee_name,
      date: r.date,
      clockIn: r.clock_in || '',
      clockOut: r.clock_out || '',
      punches: r.punches_json ? JSON.parse(r.punches_json) : undefined,
      lunchMinutes: r.lunch_minutes ?? undefined,
      workedHours: r.worked_hours,
      overtimeHours: r.overtime_hours,
      lateMinutes: r.late_minutes ?? 0,
      absence: Boolean(r.absence),
      inconsistent: Boolean(r.inconsistent),
      notes: r.notes || undefined,
      source: r.source || 'txt',
    }));

  const ignoredTimeclockIds = db
    .prepare(`SELECT timeclock_id FROM ignored_timeclock_ids`)
    .all()
    .map((r) => r.timeclock_id);

  return {
    ...modules,
    workShifts,
    operators,
    timesheetRecords,
    ignoredTimeclockIds,
  };
}

async function saveFullStateToSqlite(state) {
  const db = await getSqliteDb();
  const now = new Date().toISOString();
  db.exec('BEGIN TRANSACTION');
  try {
    // 1. Work Shifts
    db.exec('DELETE FROM work_shifts');
    const insShift = db.prepare(`
      INSERT INTO work_shifts (
        id, name, start_time, lunch_start, lunch_end, end_time,
        daily_hours, tolerance_minutes, work_days_json, color, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of state.workShifts || []) {
      insShift.run(
        s.id,
        s.name,
        s.startTime,
        s.lunchStart || '',
        s.lunchEnd || '',
        s.endTime,
        Number(s.dailyHours) || 8,
        Number(s.toleranceMinutes) || 10,
        JSON.stringify(s.workDays || [1, 2, 3, 4, 5]),
        s.color || 'blue',
        s.notes || null
      );
    }

    // 2. Operators
    db.exec('DELETE FROM operators');
    const insOp = db.prepare(`
      INSERT INTO operators (
        id, name, badge, timeclock_id, role, sector, shift_id,
        contract_type, admission_date, phone, hourly_rate,
        salary_hourly_rate, overtime_percentage, image_url, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of state.operators || []) {
      insOp.run(
        o.id,
        o.name,
        o.badge,
        o.timeclockId || null,
        o.role || 'Operador',
        o.sector || null,
        o.shiftId || null,
        o.contractType || null,
        o.admissionDate || null,
        o.phone || null,
        Number(o.hourlyRate) || 88,
        o.salaryHourlyRate != null ? Number(o.salaryHourlyRate) : null,
        o.overtimePercentage != null ? Number(o.overtimePercentage) : null,
        o.imageUrl || null,
        o.status || 'Ativo'
      );
    }

    // 3. Timesheet Records
    db.exec('DELETE FROM timesheet_records');
    const insTs = db.prepare(`
      INSERT INTO timesheet_records (
        id, badge, timeclock_id, employee_name, date, clock_in, clock_out,
        punches_json, lunch_minutes, worked_hours, overtime_hours,
        late_minutes, absence, inconsistent, notes, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of state.timesheetRecords || []) {
      insTs.run(
        r.id,
        r.badge,
        r.timeclockId || null,
        r.employeeName,
        r.date,
        r.clockIn || '',
        r.clockOut || '',
        r.punches ? JSON.stringify(r.punches) : null,
        r.lunchMinutes ?? null,
        Number(r.workedHours) || 0,
        Number(r.overtimeHours) || 0,
        Number(r.lateMinutes) || 0,
        r.absence ? 1 : 0,
        r.inconsistent ? 1 : 0,
        r.notes || null,
        r.source || 'txt'
      );
    }

    // 4. Ignored Timeclock IDs
    db.exec('DELETE FROM ignored_timeclock_ids');
    const insIgn = db.prepare(`INSERT OR IGNORE INTO ignored_timeclock_ids (timeclock_id) VALUES (?)`);
    for (const id of state.ignoredTimeclockIds || []) {
      if (id) insIgn.run(String(id));
    }

    // 5. Demais módulos ERP (clients, machines, workOrders, timeLogs, financialEntries, etc.)
    const moduleKeys = [
      'clients',
      'machines',
      'operationTypes',
      'pauseReasons',
      'suppliers',
      'sectors',
      'workOrders',
      'timeLogs',
      'financialEntries',
      'inventoryItems',
      'inventoryMovements',
      'defaultHourlyRate',
    ];
    const upsertMod = db.prepare(`
      INSERT INTO app_modules (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
    `);
    for (const k of moduleKeys) {
      if (state[k] !== undefined) {
        upsertMod.run(k, JSON.stringify(state[k]), now);
      }
    }
    upsertMod.run('initialized', 'true', now);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function sendBinary(res, status, data, mimeType, name) {
  res.writeHead(status, { 'Content-Type': mimeType || 'application/octet-stream', 'Content-Length': data.length, 'Content-Disposition': `inline; filename="${String(name || 'anexo').replace(/"/g, '')}"`, 'Cache-Control': 'private, max-age=3600' });
  res.end(data);
}

async function readStorageState() {
  if (neonEnabled()) return await readNeonState();
  return await readFullStateFromSqlite();
}

async function saveStorageState(state) {
  if (neonEnabled()) return await saveNeonState(state);
  await saveFullStateToSqlite(state);
  return true;
}

async function listAdminUsers() {
  if (neonEnabled()) return await listNeonAdminUsers();
  const db = await getSqliteDb();
  return db
    .prepare(`SELECT id, email, name, active, created_at, updated_at FROM admin_users ORDER BY created_at ASC`)
    .all()
    .map((r) => ({
      id: r.id,
      email: r.email,
      name: r.name,
      active: Boolean(r.active),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
}

async function findAdminUserByEmail(email) {
  if (neonEnabled()) return await findNeonAdminUserByEmail(email);
  const db = await getSqliteDb();
  const row = db
    .prepare(`SELECT id, email, password_hash, name, active, created_at, updated_at FROM admin_users WHERE lower(email) = lower(?) LIMIT 1`)
    .get(email);
  return row || null;
}

async function createAdminUser({ email, passwordHash, name }) {
  if (neonEnabled()) return await createNeonAdminUser({ email, passwordHash, name });
  const db = await getSqliteDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO admin_users (id, email, password_hash, name, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `).run(id, email, passwordHash, name, now, now);
  return { id, email, name, active: true, createdAt: now, updatedAt: now };
}

async function updateAdminUser(id, { email, name, active, passwordHash }) {
  if (neonEnabled()) return await updateNeonAdminUser(id, { email, name, active, passwordHash });
  const db = await getSqliteDb();
  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT id, created_at FROM admin_users WHERE id = ?`).get(id);
  if (!existing) return null;
  if (passwordHash) {
    db.prepare(`
      UPDATE admin_users SET email = ?, name = ?, active = ?, password_hash = ?, updated_at = ? WHERE id = ?
    `).run(email, name, active ? 1 : 0, passwordHash, now, id);
  } else {
    db.prepare(`
      UPDATE admin_users SET email = ?, name = ?, active = ?, updated_at = ? WHERE id = ?
    `).run(email, name, active ? 1 : 0, now, id);
  }
  return { id, email, name, active: Boolean(active), createdAt: existing.created_at, updatedAt: now };
}

async function deleteAdminUser(id) {
  if (neonEnabled()) return await deleteNeonAdminUser(id);
  const db = await getSqliteDb();
  const result = db.prepare(`DELETE FROM admin_users WHERE id = ?`).run(id);
  return Number(result?.changes || 0) > 0;
}

function operatorSafeState(state) {
  if (!state) return null;
  return {
    clients: state.clients || [],
    machines: state.machines || [],
    operationTypes: state.operationTypes || [],
    pauseReasons: state.pauseReasons || [],
    sectors: state.sectors || [],
    workOrders: state.workOrders || [],
    timeLogs: state.timeLogs || [],
    operators: state.operators || [],
    defaultHourlyRate: state.defaultHourlyRate || 0,
  };
}

function mergeOperatorState(current, incoming) {
  return {
    ...current,
    workOrders: Array.isArray(incoming?.workOrders) ? incoming.workOrders : current.workOrders,
    timeLogs: Array.isArray(incoming?.timeLogs) ? incoming.timeLogs : current.timeLogs,
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function readBuffer(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export async function handleRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  try {
    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const raw = await readBody(req);
      const payload = JSON.parse(raw || '{}');
      const email = String(payload.email || '').trim().toLowerCase();
      const password = String(payload.password || '');

      const isEnvAdmin =
        Boolean(ADMIN_EMAIL && process.env.ADMIN_PASSWORD_HASH) &&
        email === ADMIN_EMAIL &&
        verifyPassword(password, process.env.ADMIN_PASSWORD_HASH);

      if (isEnvAdmin) {
        res.setHeader('Set-Cookie', createSession('admin', email));
        return sendJson(res, 200, { authenticated: true, role: 'admin', email, name: 'Administrador Principal' });
      }

      const dbUser = email ? await findAdminUserByEmail(email) : null;
      if (dbUser && Boolean(dbUser.active) && verifyPassword(password, dbUser.password_hash)) {
        res.setHeader('Set-Cookie', createSession('admin', dbUser.email));
        return sendJson(res, 200, { authenticated: true, role: 'admin', email: dbUser.email, name: dbUser.name });
      }

      return sendJson(res, 401, { error: 'Usuário ou senha inválidos' });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/users') {
      const session = requireAdmin(req, res);
      if (!session) return;
      const users = await listAdminUsers();
      return sendJson(res, 200, {
        users,
        currentEmail: session.subject || null,
        envAdminEmail: ADMIN_EMAIL || null,
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/users') {
      if (!requireAdmin(req, res)) return;
      const raw = await readBody(req);
      const payload = JSON.parse(raw || '{}');
      const name = String(payload.name || '').trim();
      const email = String(payload.email || '').trim().toLowerCase();
      const password = String(payload.password || '');
      if (!name || !email || !email.includes('@')) {
        return sendJson(res, 400, { error: 'Informe nome e e-mail válidos.' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: 'A senha deve ter no mínimo 6 caracteres.' });
      }
      if (ADMIN_EMAIL && email === ADMIN_EMAIL) {
        return sendJson(res, 409, { error: 'Este e-mail já pertence ao administrador principal.' });
      }
      const existing = await findAdminUserByEmail(email);
      if (existing) {
        return sendJson(res, 409, { error: 'Já existe um usuário cadastrado com este e-mail.' });
      }
      const user = await createAdminUser({ email, name, passwordHash: hashPassword(password) });
      return sendJson(res, 201, { user });
    }

    const adminUserMatch = url.pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (adminUserMatch && req.method === 'PUT') {
      if (!requireAdmin(req, res)) return;
      const targetId = decodeURIComponent(adminUserMatch[1]);
      const raw = await readBody(req);
      const payload = JSON.parse(raw || '{}');
      const name = String(payload.name || '').trim();
      const email = String(payload.email || '').trim().toLowerCase();
      const active = payload.active !== undefined ? Boolean(payload.active) : true;
      const password = String(payload.password || '');
      if (!name || !email || !email.includes('@')) {
        return sendJson(res, 400, { error: 'Informe nome e e-mail válidos.' });
      }
      if (password && password.length < 6) {
        return sendJson(res, 400, { error: 'A nova senha deve ter no mínimo 6 caracteres.' });
      }
      const duplicate = await findAdminUserByEmail(email);
      if (duplicate && duplicate.id !== targetId) {
        return sendJson(res, 409, { error: 'Outro usuário já usa este e-mail.' });
      }
      const updated = await updateAdminUser(targetId, {
        email,
        name,
        active,
        passwordHash: password ? hashPassword(password) : undefined,
      });
      if (!updated) return sendJson(res, 404, { error: 'Usuário não encontrado.' });
      return sendJson(res, 200, { user: updated });
    }

    if (adminUserMatch && req.method === 'DELETE') {
      const session = requireAdmin(req, res);
      if (!session) return;
      const targetId = decodeURIComponent(adminUserMatch[1]);
      const users = await listAdminUsers();
      const target = users.find((u) => u.id === targetId);
      if (!target) return sendJson(res, 404, { error: 'Usuário não encontrado.' });
      if (session.subject && target.email.toLowerCase() === String(session.subject).toLowerCase()) {
        return sendJson(res, 400, { error: 'Você não pode excluir o usuário com o qual está logado.' });
      }
      await deleteAdminUser(targetId);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && url.pathname === '/api/auth/session') {
      const session = getSession(req);
      return sendJson(res, 200, { authenticated: Boolean(session), role: session?.role || null, subject: session?.subject || null });
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
      res.setHeader('Set-Cookie', clearSession());
      return sendJson(res, 200, { authenticated: false });
    }

    if (req.method === 'GET' && url.pathname === '/api/health') {
      let counts = null;
      if (!neonEnabled()) {
        const db = await getSqliteDb();
        counts = {
          operators: db.prepare('SELECT COUNT(*) as c FROM operators').get().c,
          workShifts: db.prepare('SELECT COUNT(*) as c FROM work_shifts').get().c,
          timesheetRecords: db.prepare('SELECT COUNT(*) as c FROM timesheet_records').get().c,
        };
      }
      return sendJson(res, 200, {
        ok: true,
        engine: neonEnabled() ? 'Neon PostgreSQL' : 'SQLite (fallback local)',
        dbPath: neonEnabled() ? 'Neon DATABASE_URL' : DB_PATH,
        counts,
      });
    }

    const attachmentMatch = url.pathname.match(/^\/api\/attachments\/([^/]+)$/);
    if (attachmentMatch && req.method === 'GET') {
      const attachment = await readNeonAttachment(decodeURIComponent(attachmentMatch[1]));
      if (!attachment) return sendJson(res, 404, { error: 'Arquivo não encontrado' });
      return sendBinary(res, 200, Buffer.from(attachment.data), attachment.mime_type, attachment.name);
    }

    if (attachmentMatch && req.method === 'PUT') {
      if (!requireAdmin(req, res)) return;
      const data = await readBuffer(req);
      if (data.length > 15 * 1024 * 1024) return sendJson(res, 413, { error: 'Arquivo excede 15 MB' });
      await saveNeonAttachment({ id: decodeURIComponent(attachmentMatch[1]), name: String(req.headers['x-file-name'] || 'anexo'), mimeType: String(req.headers['content-type'] || 'application/octet-stream'), data });
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && url.pathname === '/api/state') {
      if (!requireAdmin(req, res)) return;
      const state = await readStorageState();
      return sendJson(res, 200, { initialized: Boolean(state), state });
    }

    if (req.method === 'PUT' && url.pathname === '/api/state') {
      if (!requireAdmin(req, res)) return;
      const raw = await readBody(req);
      const payload = JSON.parse(raw || '{}');
      await saveStorageState(payload);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && url.pathname === '/api/operator-state') {
      const state = await readStorageState();
      return sendJson(res, 200, { initialized: Boolean(state), state: operatorSafeState(state) });
    }

    if (req.method === 'PUT' && url.pathname === '/api/operator-state') {
      const raw = await readBody(req);
      const incoming = JSON.parse(raw || '{}');
      const current = await readStorageState();
      if (!current) return sendJson(res, 409, { error: 'Base ainda não inicializada' });
      await saveStorageState(mergeOperatorState(current, incoming));
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: 'Rota não encontrada' });
  } catch (err) {
    console.error('[SQLite API Error]', err);
    return sendJson(res, 500, { error: String(err?.message || err) });
  }
}

const ready = ensureNeonSchema()
  .then(() => {
    if (neonEnabled() && !process.env.VERCEL) {
      return readNeonState().then(async (remote) => {
        if (!remote) {
          const local = await readFullStateFromSqlite();
          if (local) {
            await saveNeonState(local);
            console.log('[M.André ERP] Estado SQLite migrado para o Neon.');
          }
        }
      });
    }
    return undefined;
  })
  .catch((err) => {
    console.error('[M.André ERP] Falha ao preparar o Neon:', err);
    throw err;
  });

if (!process.env.VERCEL) {
  const server = http.createServer(async (req, res) => {
    await ready;
    return handleRequest(req, res);
  });
  ready.then(() => {
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`[M.André ERP] Servidor rodando em http://localhost:${PORT}`);
      console.log(`[M.André ERP] Persistência: ${neonEnabled() ? 'Neon PostgreSQL' : `SQLite fallback (${DB_PATH})`}`);
    });
  }).catch(() => { process.exitCode = 1; });
}
