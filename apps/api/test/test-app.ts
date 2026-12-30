import type { INestApplication, Type } from '@nestjs/common';
import { createHmac } from 'node:crypto';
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

const b64 = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const hmac = (data: string, secret: string) =>
  createHmac('sha256', secret).update(data).digest('base64url');

/** Assina um token no formato HS256 que a API legada emitia. */
export function signLegacyToken(
  user: { id: string; email: string },
  secret = 'test-secret',
): string {
  const iat = Math.floor(Date.now() / 1000);
  const data = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
    sub: user.id,
    email: user.email,
    iat,
    exp: iat + 7 * 86_400,
  })}`;
  return `${data}.${hmac(data, secret)}`;
}

export const legacyToken = (secret = 'test-secret') =>
  signLegacyToken(TEST_USER, secret);

/** Verifica um token como a API legada fazia. */
export function legacyVerify(token: string): Record<string, unknown> {
  const [header = '', body = '', signature] = token.split('.');
  const read = (part: string) =>
    JSON.parse(Buffer.from(part, 'base64url').toString()) as Record<
      string,
      unknown
    >;
  if (read(header).alg !== 'HS256') throw new Error('Algoritmo inesperado.');
  if (signature !== hmac(`${header}.${body}`, 'test-secret')) {
    throw new Error('Assinatura inválida.');
  }
  return read(body);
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
