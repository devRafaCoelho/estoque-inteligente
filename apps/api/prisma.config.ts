import fs from 'node:fs';
import { defineConfig } from 'prisma/config';

// Configuração da CLI do Prisma. Variáveis já definidas têm precedência.
if (fs.existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node --no-warnings prisma/seed.ts',
  },
  // Opcional para que `prisma generate` funcione sem banco.
  datasource: { url: process.env.DATABASE_URL },
});
