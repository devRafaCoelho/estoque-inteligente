import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';
import { ConfigError } from './shared/config/config.js';
import { loadConfig } from './shared/config/load-config.js';

function readConfig() {
  try {
    return loadConfig();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    new Logger('Config').error(error.message);
    process.exit(1);
  }
}

const config = readConfig();
const app = setupApp(await NestFactory.create(AppModule.forRoot(config)));
await app.listen(config.port);
