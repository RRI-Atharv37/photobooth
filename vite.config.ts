import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
  build: { target: 'es2022' },
  worker: { format: 'es' },
  // wasm-webp locates its wasm through import.meta.url, which pre-bundling would break.
  optimizeDeps: { exclude: ['wasm-webp'] },
  server: { port: 5173 },
});
