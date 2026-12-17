// Shared by the browser scripts: serve the built site with `vite preview` on a fixed port,
// and stop it again when done.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Chrome flags that keep WebGL on the GPU in headless mode (macOS). */
export const GPU_ARGS = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'];

export function requireBuild() {
  if (!existsSync(join(root, 'dist/index.html'))) {
    console.error('No build found: run `npm run build` first.');
    process.exit(2);
  }
}

/** Starts `vite preview` on the port; resolves with { url, stop }. */
export function startPreview(port) {
  const child = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`vite preview did not start on port ${port}`));
    }, 20000);
    child.stdout.on('data', (d) => {
      if (String(d).includes(String(port))) {
        clearTimeout(timer);
        resolve({ url: `http://127.0.0.1:${port}`, stop: () => child.kill() });
      }
    });
    child.stderr.on('data', (d) => process.stderr.write(d));
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`vite preview exited (${code}); is port ${port} already in use?`));
    });
  });
}
