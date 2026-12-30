import config from '@estoque/config/eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';

export default defineConfig(
  // O JavaScript do web fica fora do lint até ser convertido (spec 019).
  // As pastas `estoque-inteligente-*` são repositórios separados.
  globalIgnores([
    'apps/web/**/*.{js,jsx,mjs}',
    'apps/web/dev-dist/',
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
