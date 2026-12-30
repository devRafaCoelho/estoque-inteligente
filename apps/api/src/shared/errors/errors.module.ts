import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { ErrorReporter } from '../telemetry/error-reporter.js';
import { DomainErrorRegistry } from './domain-error.registry.js';
import { ProblemDetailsFilter } from './problem-details.filter.js';

@Global()
@Module({
  providers: [
    DomainErrorRegistry,
    {
      provide: ErrorReporter,
      inject: [APP_CONFIG],
      useFactory: ({ env, telemetry }: AppConfig) =>
        new ErrorReporter(telemetry.sentryDsn, env),
    },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
  exports: [DomainErrorRegistry],
})
export class ErrorsModule {}
