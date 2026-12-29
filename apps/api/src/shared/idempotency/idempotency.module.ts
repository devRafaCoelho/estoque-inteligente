import { Global, Module, type OnModuleInit } from '@nestjs/common';
import { DomainErrorRegistry } from '../errors/domain-error.registry.js';
import {
  IdempotencyMismatchError,
  IdempotencyStore,
} from './idempotency.store.js';

@Global()
@Module({ providers: [IdempotencyStore], exports: [IdempotencyStore] })
export class IdempotencyModule implements OnModuleInit {
  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    this.errors.register(IdempotencyMismatchError, (error) => ({
      status: 422,
      detail: error.message,
    }));
  }
}
