import { parseConfig, type AppConfig } from '../src/shared/config/config.js';

export function testConfig(overrides: Record<string, string> = {}): AppConfig {
  return parseConfig({
    NODE_ENV: 'test',
    // Porta sem servidor: estes testes não usam banco.
    DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test',
    JWT_SECRET: 'test-secret',
    // Os testes nunca chamam uma IA real.
    AI_API_KEY: '',
    ...overrides,
  });
}
