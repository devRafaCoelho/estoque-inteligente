import type { DynamicModule } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import type { AppLogger } from './logger.js';

/**
 * O middleware de requisição é montado antes dos demais (ver `app.setup.ts`);
 * aqui o nestjs-pino só liga o logger da requisição ao contexto.
 */
export function loggingModule(logger: AppLogger): DynamicModule {
  return LoggerModule.forRoot({ pinoHttp: { logger }, useExisting: true });
}
