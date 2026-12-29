import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { TransactionRunner } from '../src/shared/database/transaction-runner.js';
import { createMigratedDatabase } from './database.js';
import { testConfig } from './test-config.js';

/** Banco migrado e descartável para testes de repositório. */
export async function createTestDb() {
  const url = await createMigratedDatabase();
  const config = testConfig({ DATABASE_URL: url });
  const prisma = new PrismaService(config);
  const tx = new TransactionRunner(prisma);
  return {
    url,
    config,
    prisma,
    tx,
    createUser: (
      data: {
        email?: string;
        firstName?: string;
        passwordHash?: string | null;
      } = {},
    ) =>
      prisma.user.create({
        data: {
          firstName: 'Ana',
          email: `${randomUUID()}@example.com`,
          ...data,
        },
      }),
    close: () => prisma.$disconnect(),
  };
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;
