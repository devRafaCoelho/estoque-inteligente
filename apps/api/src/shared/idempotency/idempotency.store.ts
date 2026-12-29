import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import type { Prisma } from '../../generated/prisma/client.js';
import { TransactionRunner } from '../database/transaction-runner.js';
import type { EventLogger } from '../logging/logger.js';
import { requestHash, type IdempotentRequest } from './request-hash.js';

const TTL_HOURS = 24;
const CLEANUP_BATCH = 100;

export class IdempotencyMismatchError extends Error {
  constructor() {
    super('Esta Idempotency-Key já foi usada com outra requisição');
    this.name = 'IdempotencyMismatchError';
  }
}

export interface IdempotencyScope extends IdempotentRequest {
  readonly userId: string;
  readonly key: string;
}

export interface IdempotentResult<T> {
  readonly body: T;
  readonly replayed: boolean;
}

/** Executa uma operação uma vez por chave, na mesma transação. */
@Injectable()
export class IdempotencyStore {
  constructor(
    @Inject(TransactionRunner) private readonly db: TransactionRunner,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  run<T extends object>(
    request: IdempotencyScope,
    work: () => Promise<T>,
    statusCode = 200,
  ): Promise<IdempotentResult<T>> {
    const { userId, key } = request;
    const hash = requestHash(request);
    return this.db.run(async () => {
      const client = this.db.client;
      await client.$executeRaw`
        DELETE FROM idempotency_keys
        WHERE user_id = ${userId}::uuid AND key = ${key} AND expires_at <= now()`;
      // Pular linhas travadas evita deadlock entre limpezas simultâneas.
      await client.$executeRaw`
        DELETE FROM idempotency_keys WHERE (user_id, key) IN (
          SELECT user_id, key FROM idempotency_keys
          WHERE expires_at <= now()
          ORDER BY expires_at LIMIT ${CLEANUP_BATCH}
          FOR UPDATE SKIP LOCKED)`;

      // Outra transação com a mesma chave espera aqui o desfecho desta.
      const reserved = await client.$executeRaw`
        INSERT INTO idempotency_keys
          (user_id, key, request_hash, status_code, response, expires_at)
        VALUES (${userId}::uuid, ${key}, ${hash}, ${statusCode}, '{}'::jsonb,
          now() + make_interval(hours => ${TTL_HOURS}::int))
        ON CONFLICT (user_id, key) DO NOTHING`;
      const where = { userId_key: { userId, key } };

      if (!reserved) {
        const stored = await client.idempotencyKey.findUniqueOrThrow({ where });
        if (stored.requestHash !== hash) {
          this.logger.warn(
            { event: 'idempotency.mismatch', userId },
            'idempotency.mismatch',
          );
          throw new IdempotencyMismatchError();
        }
        this.logger.info(
          { event: 'idempotency.replayed', userId },
          'idempotency.replayed',
        );
        // A mesma requisição produziu e guardou este corpo.
        return { body: stored.response as T, replayed: true };
      }

      const body = await work();
      await client.idempotencyKey.update({
        where,
        data: { response: body as Prisma.InputJsonObject },
      });
      return { body, replayed: false };
    });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.db.client.idempotencyKey.deleteMany({ where: { userId } });
  }
}
