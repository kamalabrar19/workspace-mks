import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const cwd = process.cwd();

function startNodeProcess(label, args) {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: 'inherit',
    shell: false,
    env: { ...process.env, NODE_ENV: 'development' },
  });
  child.on('exit', (code, signal) => {
    if (signal !== 'SIGTERM' && signal !== 'SIGINT' && code !== 0) {
      console.error(`[${label}] berhenti dengan kode ${code}`);
    }
  });
  return child;
}

const serverProc = startNodeProcess('api', ['--watch', resolve(cwd, 'server/index.js')]);
const clientProc = startNodeProcess('vite', [
  resolve(cwd, 'node_modules/vite/bin/vite.js'),
  '--host',
  '127.0.0.1',
]);

function shutdown() {
  serverProc.kill();
  clientProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
