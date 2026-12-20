/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => {
  // TTS_API_KEY (from .env.local, no VITE_ prefix) stays in this Node process: the proxy adds it, the browser never sees it.
  const { TTS_API_KEY } = loadEnv(mode, process.cwd(), 'TTS_');
  return {
    plugins: [react(), basicSsl()],
    // Neural TTS is reached through this proxy at 127.0.0.1:8808: either the VPS VieNeu service through `npm run tts:vps`
    // (SSH tunnel, needs TTS_API_KEY) or the local server `npm run tts`. Absent server → browser voice fallback.
    // HTTPS with a self-signed certificate on all interfaces: the microphone (speech recognition) only works in a secure context,
    // and a tablet reaches the dev machine by IP (https://<LAN-IP>:5173), not localhost. The /tts proxy stays same-origin.
    server: { host: true, https: {}, proxy: { '/tts': { target: 'http://127.0.0.1:8808', changeOrigin: false, rewrite: (p) => p.replace(/^\/tts/, ''), headers: TTS_API_KEY ? { authorization: `Bearer ${TTS_API_KEY}` } : {} } } },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test-setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});
