import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  // Preserva os metadados que o Nest usa para injetar dependências por tipo.
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: true } },
  test: {
    include: ['src/**/*.spec.ts'],
    // Os testes de integração precisam de banco e rodam em `pnpm test:e2e`.
    exclude: [...configDefaults.exclude, '**/*.int.spec.ts'],
    setupFiles: ['reflect-metadata'],
  },
});
