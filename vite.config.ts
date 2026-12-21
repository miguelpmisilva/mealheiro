import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Caminhos relativos: a mesma versão funciona no PC e publicada numa subpasta de um site
  base: './',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173 },
  test: { environment: 'node' },
});
