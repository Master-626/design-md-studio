import { defineConfig } from 'vite';

export default defineConfig({
  base: '/design-md-studio/',
  build: { target: 'es2022', sourcemap: false },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
