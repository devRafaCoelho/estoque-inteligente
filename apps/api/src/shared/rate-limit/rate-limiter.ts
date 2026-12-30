import type {
  DailyRateLimiter,
  RateLimitKind,
  RateLimitUsage,
} from './daily-rate-limiter.js';

/** Porta assíncrona, para aceitar um armazenamento externo no futuro. */
export interface RateLimiter {
  /** Devolve `null` com o limite desligado e recusa com 429 sem cota. */
  consume(userId: string, kind: RateLimitKind): Promise<RateLimitUsage | null>;
}
export const RATE_LIMITER = Symbol('RATE_LIMITER');

/** Compartilha os contadores usados diretamente por `inventory`. */
export class InMemoryRateLimiter implements RateLimiter {
  constructor(private readonly counters: DailyRateLimiter) {}

  async consume(userId: string, kind: RateLimitKind) {
    return this.counters.consume(userId, kind);
  }
}
