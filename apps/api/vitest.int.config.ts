import { defineConfig } from 'vitest/config';

// Chamado por `tools/run-e2e.mjs`, que fornece o banco e limpa o que sobrar.
export default defineConfig({
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: true } },
  test: {
    include: ['{src,prisma,test}/**/*.int.spec.ts'],
    setupFiles: ['reflect-metadata'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
