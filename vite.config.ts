/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react(), basicSsl()],
  // Local neural TTS (tools/tts/run-server.sh) is reached through this proxy; absent server → browser voice fallback.
  // HTTPS with a self-signed certificate on all interfaces: the microphone (speech recognition) only works in a secure context,
  // and a tablet reaches the dev machine by IP (https://<LAN-IP>:5173), not localhost. The /tts proxy stays same-origin.
  server: { host: true, https: {}, proxy: { '/tts': { target: 'http://127.0.0.1:8808', changeOrigin: false, rewrite: (p) => p.replace(/^\/tts/, '') } } },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
