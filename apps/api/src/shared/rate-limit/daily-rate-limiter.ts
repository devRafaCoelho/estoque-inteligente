import { ProblemException } from '../errors/problem-exception.js';

export type RateLimitKind = 'parse' | 'chat';

export interface RateLimitUsage {
  limit: number;
  used: number;
  remaining: number;
}

const DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
});

const messageFor = (kind: RateLimitKind, limit: number) =>
  kind === 'chat'
    ? `Você atingiu o limite diário do assistente (${limit} mensagens). Tente novamente amanhã.`
    : `Você atingiu o limite diário de interpretações (${limit}: texto e foto). Tente novamente amanhã.`;

/** Cota diária em memória, por pessoa e tipo. Limite 0 desliga a contagem. */
export class DailyRateLimiter {
  private readonly counters = new Map<string, number>();
  private day = '';

  constructor(
    private readonly limits: Partial<Record<RateLimitKind, number>>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Devolve `null` quando o limite está desligado. */
  consume(userId: string, kind: RateLimitKind): RateLimitUsage | null {
    const limit = this.limits[kind] ?? 0;
    if (limit <= 0) return null;
    const day = this.today();
    const key = `${kind}:${userId}`;
    const used = this.counters.get(key) ?? 0;
    if (used >= limit) {
      throw new ProblemException({
        status: 429,
        detail: messageFor(kind, limit),
        details: { code: 'ai_daily_limit', kind, limit, used, day },
      });
    }
    this.counters.set(key, used + 1);
    return { limit, used: used + 1, remaining: limit - used - 1 };
  }

  /** Como `consume`, mas devolve `false` quando a cota acabou. */
  tryConsume(userId: string, kind: RateLimitKind): boolean {
    const limit = this.limits[kind] ?? 0;
    if (limit > 0 && this.used(userId, kind) >= limit) return false;
    this.consume(userId, kind);
    return true;
  }

  used(userId: string, kind: RateLimitKind): number {
    this.today();
    return this.counters.get(`${kind}:${userId}`) ?? 0;
  }

  private today(): string {
    const day = DAY.format(this.now());
    if (day !== this.day) {
      this.counters.clear();
      this.day = day;
    }
    return day;
  }
}
