import config from '@estoque/config/eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';

const PLATFORM = 'Use a camada platform/ (ADR-0007).';
const API = 'Use o cliente HTTP de shared/api-client.';

export default defineConfig(
  // As pastas `estoque-inteligente-*` são repositórios separados.
  globalIgnores([
    'apps/web/dev-dist/',
    'apps/web/dist-android/',
    'apps/web/android/',
    'infra/cdk.out/',
    'estoque-inteligente-*/',
    'tools/arch-fixtures/',
    'apps/api/src/generated/',
  ]),
  config,
  {
    files: ['tools/**/*.mjs', 'apps/web/scripts/**/*.mjs', '*.cjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/web/src/{app,features,shared}/**/*.{ts,tsx}'],
    ignores: ['**/*.spec.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...[
          'sessionStorage',
          'localStorage',
          'navigator',
          'Notification',
          'SpeechRecognition',
          'webkitSpeechRecognition',
        ].map((name) => ({ name, message: PLATFORM })),
      ],
      'no-restricted-properties': [
        'error',
        ...[
          'sessionStorage',
          'localStorage',
          'navigator',
          'open',
          'google',
          'AppleID',
        ].map((property) => ({
          object: 'window',
          property,
          message: PLATFORM,
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@zxing/*',
                '@capacitor/*',
                '@capacitor-community/*',
                '@capgo/*',
              ],
              message: PLATFORM,
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/{app,features}/**/*.{ts,tsx}'],
    ignores: ['**/*.spec.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "CallExpression[callee.name='fetch']", message: API },
        {
          selector: "CallExpression[callee.property.name='fetch']",
          message: API,
        },
      ],
    },
  },
);
