import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { createMigratedDatabase } from '../../../test/database.js';
import { testConfig } from '../../../test/test-config.js';
import { AppModule } from '../../app.module.js';
import { DomainErrorRegistry } from '../errors/domain-error.registry.js';
import { mapError } from '../errors/map-error.js';
import { PrismaService } from './prisma.service.js';
import { seedCatalogs } from './seed-catalogs.js';

async function startApp(overrides: Record<string, string> = {}) {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot(testConfig(overrides))],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  return app;
}

describe('PrismaService', () => {
  it('queries the database through the injected client [CA-08]', async () => {
    const app = await startApp({
      DATABASE_URL: await createMigratedDatabase(),
    });
    const prisma = app.get(PrismaService);
    await seedCatalogs(prisma);

    const total = await prisma.stockUnitOption.count();

    expect(total).toBe(10);
    await app.close();
  });

  it('surfaces unique violations that map to 409 [CA-11]', async () => {
    const app = await startApp({
      DATABASE_URL: await createMigratedDatabase(),
    });
    const prisma = app.get(PrismaService);
    const data = { firstName: 'Ana', email: 'ana@example.com' };
    await prisma.user.create({ data });

    const error: unknown = await prisma.user
      .create({ data })
      .catch((e: unknown) => e);

    expect(mapError(error, new DomainErrorRegistry()).status).toBe(409);
    await app.close();
  });

  it('lets the application start while the database is down [CA-08]', async () => {
    const app = await startApp();

    await expect(app.get(PrismaService).user.count()).rejects.toThrow();
    await app.close();
  });
});
