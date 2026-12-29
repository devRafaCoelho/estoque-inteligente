import config from '@estoque/config/eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';

export default defineConfig(
  // O código legado fica fora do lint (spec 002).
  // As pastas `estoque-inteligente-*` são repositórios separados.
  globalIgnores([
    'legacy/',
    'apps/web/',
    'estoque-inteligente-*/',
    'tools/arch-fixtures/',
    'apps/api/src/generated/',
  ]),
  config,
  {
    files: ['tools/**/*.mjs', '*.cjs'],
    languageOptions: { globals: globals.node },
  },
);
