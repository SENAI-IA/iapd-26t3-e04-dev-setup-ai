// Configuração dos testes TypeScript (Vitest). Separada do vite.config.mts para não carregar
// os plugins do Electron. Ambiente padrão: Node; testes do renderer declaram jsdom no topo do arquivo.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    environment: 'node',
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['electron/**/*.ts', 'shared/**/*.ts', 'src/**/*.{ts,tsx}'],
      exclude: ['**/*.d.ts'],
      // html para navegar; coverage.txt e coverage-summary.json para ler no Git; lcov.info para ferramentas.
      reporter: ['text', 'text-summary', 'html', 'json-summary', 'lcovonly', ['text', { file: 'coverage.txt' }]],
      reportsDirectory: 'coverage/ts',
      thresholds: { statements: 60, branches: 60, functions: 60, lines: 60 },
    },
  },
});
