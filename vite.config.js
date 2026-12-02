import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const WS_PORT = process.env.WS_PORT || 8081;

export default defineConfig({
  root: fileURLToPath(new URL('./client', import.meta.url)),
  server: {
    host: true, // expose on the LAN so a second device can join
    proxy: {
      '/ws': {
        target: `ws://localhost:${WS_PORT}`,
        ws: true,
      },
    },
  },
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
});