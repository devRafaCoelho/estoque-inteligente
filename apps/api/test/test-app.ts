import type { INestApplication, Type } from '@nestjs/common';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { createLogger } from '../src/shared/logging/logger.js';
import { testConfig } from './test-config.js';

// O nestjs-pino guarda um único logger raiz por processo, então todos os
// apps de um arquivo de teste escrevem no mesmo destino.
const lines: string[] = [];
const logger = createLogger(testConfig(), {
  write: (line: string) => {
    lines.push(line);
  },
});

export { lines as testLogs, logger as testLogger };

export const TEST_USER = {
  id: '6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f',
  email: 'ana@example.com',
};

const LEGACY_SIGNER = fileURLToPath(
  new URL('../../../legacy/api/src/helpers/signToken.js', import.meta.url),
);

/** Assina um token com o código real da API legada. */
export function legacyToken(secret = 'test-secret'): string {
  return execFileSync(
    process.execPath,
    [
      '-e',
      'process.stdout.write(require(process.argv[1]).signToken(JSON.parse(process.argv[2])))',
      LEGACY_SIGNER,
      JSON.stringify({ sub: TEST_USER.id, email: TEST_USER.email }),
    ],
    {
      cwd: path.dirname(LEGACY_SIGNER),
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://localhost/test',
        JWT_SECRET: secret,
        JWT_EXPIRATION: '7d',
      },
    },
  );
}

/** Verifica um token com o código real da API legada. */
export function legacyVerify(token: string): Record<string, unknown> {
  const output = execFileSync(
    process.execPath,
    [
      '-e',
      'process.stdout.write(JSON.stringify(require(process.argv[1]).verifyToken(process.argv[2])))',
      LEGACY_SIGNER,
      token,
    ],
    {
      cwd: path.dirname(LEGACY_SIGNER),
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://localhost/test',
        JWT_SECRET: 'test-secret',
      },
    },
  );
  return JSON.parse(output) as Record<string, unknown>;
}

export interface TestApp {
  app: INestApplication;
  url: string;
  /** Cabeçalho `Authorization` aceito pela API. */
  auth: Record<string, string>;
  rawLogs: string[];
  logs(): Record<string, unknown>[];
  close(): Promise<void>;
}

export async function createTestApp(
  options: {
    controllers?: Type[];
    env?: Record<string, string>;
  } = {},
): Promise<TestApp> {
  lines.length = 0;
  const config = testConfig(options.env);
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot(config, logger)],
    controllers: options.controllers ?? [],
  }).compile();
  const app = setupApp(moduleRef.createNestApplication(), logger);
  await app.listen(0, '127.0.0.1');
  return {
    app,
    url: await app.getUrl(),
    auth: { Authorization: `Bearer ${legacyToken(config.jwtSecret)}` },
    rawLogs: lines,
    logs: () =>
      lines.map((line) => JSON.parse(line) as Record<string, unknown>),
    close: () => app.close(),
  };
}
