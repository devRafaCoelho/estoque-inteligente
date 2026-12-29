import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from './prisma.service.js';

export type DatabaseClient = Prisma.TransactionClient;

/** Violação de restrição única detectada pelo Prisma. */
export const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  Reflect.get(error, 'code') === 'P2002';

/**
 * Propaga a transação corrente pelo contexto assíncrono, para que
 * repositórios de módulos diferentes participem dela (ADR-0022).
 */
@Injectable()
export class TransactionRunner {
  private readonly storage = new AsyncLocalStorage<DatabaseClient>();

  constructor(private readonly prisma: PrismaService) {}

  /** Cliente da transação corrente ou, fora dela, o cliente comum. */
  get client(): DatabaseClient {
    return this.storage.getStore() ?? this.prisma;
  }

  get inTransaction(): boolean {
    return this.storage.getStore() !== undefined;
  }

  /** Uma chamada aninhada reaproveita a transação já aberta. */
  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.storage.getStore()) return work();
    return this.prisma.$transaction(
      (tx) => this.storage.run(tx, work),
      // Folga para o Neon acordando e para a CPU limitada do Render Free.
      { maxWait: 10_000, timeout: 15_000 },
    );
  }
}
