import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages отдаёт сайт из подпапки репозитория; локальный preview и e2e работают от корня
  base: process.env.GITHUB_PAGES === 'true' ? '/ww2-museum/' : '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
