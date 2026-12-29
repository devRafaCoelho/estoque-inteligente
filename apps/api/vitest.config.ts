import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Preserva os metadados que o Nest usa para injetar dependências por tipo.
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: true } },
  test: {
    include: ['src/**/*.spec.ts'],
    setupFiles: ['reflect-metadata'],
  },
});
