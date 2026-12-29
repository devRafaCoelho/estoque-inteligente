import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { DomainErrorRegistry } from './domain-error.registry.js';
import { ProblemDetailsFilter } from './problem-details.filter.js';

@Global()
@Module({
  providers: [
    DomainErrorRegistry,
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
  exports: [DomainErrorRegistry],
})
export class ErrorsModule {}
