/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  // Local neural TTS (tools/tts/run-server.sh) is reached through this proxy; absent server → browser voice fallback.
  // Plain http://localhost:5173: browsers allow the microphone on localhost without HTTPS.
  server: { proxy: { '/tts': { target: 'http://127.0.0.1:8808', changeOrigin: false, rewrite: (p) => p.replace(/^\/tts/, '') } } },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
