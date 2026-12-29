import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { pino } from 'pino';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';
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
const app = setupApp(
  await NestFactory.create(AppModule.forRoot(config, logger), {
    bufferLogs: true,
  }),
  logger,
);
await app.listen(config.port);
