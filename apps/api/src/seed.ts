import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { loadDatabaseUrl } from './shared/config/load-config.js';
import { seedCatalogs } from './shared/database/seed-catalogs.js';

const client = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadDatabaseUrl() }),
});
try {
  await seedCatalogs(client);
} finally {
  await client.$disconnect();
}
