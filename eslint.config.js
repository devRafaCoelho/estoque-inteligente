import config from '@estoque/config/eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig(
  // O código legado fica fora do lint (spec 002).
  // As pastas `estoque-inteligente-*` são repositórios separados.
  globalIgnores(['legacy/', 'apps/web/', 'estoque-inteligente-*/']),
  config,
);
