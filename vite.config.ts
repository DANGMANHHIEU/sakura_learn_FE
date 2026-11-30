/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_DEV_PROXY_TARGET || 'http://localhost:8080';
  return {
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      // Dev: /api -> backend thật (all-in-one, cổng 8080). Bật VITE_USE_MSW=true để chạy bằng MSW thay vì backend.
      proxy: { '/api': { target, changeOrigin: true } },
    },
    test: {
      globals: true,
      exclude: ['e2e/**', 'node_modules/**', 'dist/**'],   // e2e/ là của Playwright (pnpm e2e)
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      restoreMocks: true,
      // Node fetch cần URL tuyệt đối
      env: { VITE_API_BASE_URL: 'http://api.test' },
    },
  };
});
