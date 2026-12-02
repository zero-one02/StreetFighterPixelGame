// `npm run dev` entry: start the WebSocket server and the Vite dev server together.
// We spawn both as child processes so one command brings up the whole demo.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const WS_PORT = process.env.WS_PORT || '8081';
const VITE_PORT = process.env.VITE_PORT || '5173';

function run(name, command, args, color) {
  const prefix = `\x1b[${color}m[${name}]\x1b[0m`;
  const child = spawn(command, args, {
    cwd: root,
    env: { ...process.env, WS_PORT, VITE_PORT },
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const pipe = (stream, isErr) => {
    let buf = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buf += chunk;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (line.length) (isErr ? console.error : console.log)(`${prefix} ${line}`);
      }
    });
  };
  pipe(child.stdout, false);
  pipe(child.stderr, true);
  child.on('exit', (code) => {
    console.log(`${prefix} exited with code ${code}`);
  });
  return child;
}

console.log(`\x1b[2mStarting WS server (port ${WS_PORT}) and Vite dev server (port ${VITE_PORT})...\x1b[0m`);

const procs = [
  run('server', 'node', ['--watch', 'server/index.js'], '33'), // yellow
  run('vite', 'npx', ['vite', '--host', '--port', VITE_PORT], '36'), // cyan
];

const shutdown = () => {
  for (const p of procs) p.kill('SIGTERM');
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);