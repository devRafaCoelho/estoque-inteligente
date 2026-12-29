import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { pino } from 'pino';
import { AppModule } from './app.module.js';
import {
  keepAliveOnUncaughtErrors,
  loadLegacyApp,
} from './legacy-bridge/legacy-app.js';
import { createApiServer } from './server.js';
import { ConfigError } from './shared/config/config.js';
import { loadConfig } from './shared/config/load-config.js';
import { createLogger } from './shared/logging/logger.js';

function readConfig() {
  try {
    return loadConfig();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    pino().fatal(error.message);
    process.exit(1);
  }
}

const config = readConfig();
const logger = createLogger(config);
const legacy = await loadLegacyApp();
const app = await NestFactory.create(AppModule.forRoot(config, logger), {
  bufferLogs: true,
});
const server = await createApiServer(app, legacy, logger);
await server.listen(config.port, '0.0.0.0');
keepAliveOnUncaughtErrors(logger);
logger.info(`API ouvindo na porta ${config.port}`);
void legacy.warmUp();
