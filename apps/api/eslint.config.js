import config from '@estoque/config/eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig(globalIgnores(['src/generated/']), config, {
  files: ['src/**/*.ts'],
  ignores: ['src/shared/config/**'],
  rules: {
    'no-restricted-properties': [
      'error',
      {
        object: 'process',
        property: 'env',
        message: 'Use a configuração validada de shared/config.',
      },
    ],
  },
});
