import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';

const api = spawn(process.execPath, ['server/index.mjs'], {
  stdio: 'inherit',
  env: process.env,
});

const vite = spawn(isWin ? 'npx.cmd' : 'npx', ['vite', '--host'], {
  stdio: 'inherit',
  env: process.env,
  shell: isWin,
});

function shutdown() {
  try {
    api.kill();
  } catch {
    // ignore
  }
  try {
    vite.kill();
  } catch {
    // ignore
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

api.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[dev] Servidor SQLite encerrou com código ${code}`);
  }
});

vite.on('exit', (code) => {
  shutdown();
  process.exit(code ?? 0);
});
