import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';

// Porta provisória, para conviver com a API legada na 3001.
const PORT = 3002;

const app = setupApp(await NestFactory.create(AppModule));
await app.listen(PORT);
