import { fail, prepare, startApi } from './bootstrap.js';
import { loadDirectDatabaseUrl } from './shared/config/load-config.js';
import { migrateDatabase } from './startup/migrate.js';

// Entrada do container: prepara o banco antes de abrir a porta (ADR-0021).
const { config, logger } = prepare();
try {
  await migrateDatabase({ databaseUrl: loadDirectDatabaseUrl(), logger });
} catch (error) {
  fail(error, logger);
}
await startApi(config, logger);
