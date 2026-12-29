import type { INestApplication, Type } from '@nestjs/common';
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

export interface TestApp {
  app: INestApplication;
  url: string;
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
    rawLogs: lines,
    logs: () =>
      lines.map((line) => JSON.parse(line) as Record<string, unknown>),
    close: () => app.close(),
  };
}
