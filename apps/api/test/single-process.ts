import fs from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { InjectionToken, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { loadLegacyApp } from '../src/legacy-bridge/legacy-app.js';
import {
  RECEIPT_PARSER,
  type ReceiptImage,
  type ReceiptParser,
} from '../src/modules/inventory/application/ports/receipt-parser.js';
import { createApiServer } from '../src/server.js';
import { testLogger, testLogs } from './test-app.js';
import { testConfig } from './test-config.js';

export interface UploadedFile {
  buffer: Buffer;
  path?: string;
}

/**
 * Sobe o processo único e o legado avulso. O legado lê o ambiente uma vez
 * por processo, então cada arquivo de teste chama isto uma só vez.
 */
export async function startSingleProcess(
  databaseUrl: string,
  controllers: Type[] = [],
  overrides: [InjectionToken, unknown][] = [],
  apiEnv: Record<string, string> = {},
) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'single-'));
  const env = {
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    JWT_SECRET: 'test-secret',
    LOG_LEVEL: 'error',
    CORS_ORIGIN: 'http://localhost:5173',
  };
  Object.assign(process.env, env, {
    AI_API_KEY: '',
    SMTP_HOST: '',
    GOOGLE_CLIENT_ID: '',
    APPLE_CLIENT_ID: '',
    VAPID_PUBLIC_KEY: '',
    VAPID_PRIVATE_KEY: '',
    EMAIL_PREVIEW_DIR: path.join(workDir, 'emails'),
  });

  const legacy = await loadLegacyApp();
  const builder = Test.createTestingModule({
    imports: [
      AppModule.forRoot(
        testConfig({ ...env, UPLOAD_MAX_MB: '1', ...apiEnv }),
        testLogger,
      ),
    ],
    controllers,
  });
  let stub: ((file: UploadedFile) => unknown) | undefined;
  const receipts: ReceiptParser = {
    async parse(image: ReceiptImage) {
      if (!stub) throw new Error('Leitor de cupom não simulado.');
      stub({ ...image, buffer: Buffer.from(image.buffer) });
      return {
        action: 'add',
        parser: 'vision',
        storeName: null,
        items: [
          {
            name: 'Arroz',
            quantity: 1,
            unit: 'kg',
            category: 'grocery',
            unitPrice: null,
            confidence: 0.9,
          },
        ],
      };
    },
  };
  builder.overrideProvider(RECEIPT_PARSER).useValue(receipts);
  for (const [token, value] of overrides) {
    builder.overrideProvider(token).useValue(value);
  }
  const moduleRef = await builder.compile();
  const server = await createApiServer(
    moduleRef.createNestApplication(),
    legacy,
    testLogger,
  );
  const port = await server.listen(0, '127.0.0.1');
  await legacy.warmUp();

  const standalone = createServer(legacy.handle);
  await new Promise<void>((r) => standalone.listen(0, '127.0.0.1', r));

  const require = createRequire(import.meta.url);
  const { signToken } =
    require('@estoque/legacy-api/src/helpers/signToken.js') as {
      signToken(payload: { sub: string; email: string }): string;
    };

  return {
    /** Provider da aplicação em execução. */
    get: <T>(token: InjectionToken<T>): T => moduleRef.get<T>(token),
    /** Token assinado pelo código do legado. */
    legacyToken: (user: { id: string; email: string }) =>
      signToken({ sub: user.id, email: user.email }),
    url: `http://127.0.0.1:${port}`,
    legacyUrl: `http://127.0.0.1:${(standalone.address() as AddressInfo).port}`,
    rawLogs: testLogs,
    logs: () =>
      testLogs.map((line) => JSON.parse(line) as Record<string, unknown>),
    /** Troca a leitura do cupom, que dependeria de IA externa. */
    stubReceiptParser(fn: (file: UploadedFile) => unknown) {
      stub = fn;
    },
    async close() {
      for (const http of [server.http, standalone]) {
        http.closeAllConnections();
        await new Promise((r) => http.close(r));
      }
      await server.closeApps();
      fs.rmSync(workDir, { recursive: true, force: true });
    },
  };
}

export type SingleProcess = Awaited<ReturnType<typeof startSingleProcess>>;
