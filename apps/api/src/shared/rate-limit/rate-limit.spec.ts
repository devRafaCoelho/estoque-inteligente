import { Body, Controller, Post } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { readProblem } from '../../../test/probe.controller.js';
import { createTestApp, type TestApp } from '../../../test/test-app.js';
import { DailyRateLimiter } from './daily-rate-limiter.js';
import { DailyLimit } from './rate-limit.guard.js';
import { InMemoryRateLimiter, type RateLimiter } from './rate-limiter.js';

@Controller('limited')
class LimitedController {
  @Post()
  @DailyLimit('parse')
  run(@Body({ schema: z.object({ text: z.string() }) }) body: object) {
    return body;
  }
}

describe('DailyRateLimiter', () => {
  it('renews the quota at midnight in São Paulo [CA-05]', () => {
    let now = new Date('2026-12-29T12:00:00Z');
    const limiter = new DailyRateLimiter({ parse: 1 }, () => now);
    limiter.consume('a', 'parse');
    now = new Date('2026-12-30T02:59:00Z');
    expect(() => limiter.consume('a', 'parse')).toThrow();
    expect(limiter.consume('b', 'parse')?.used).toBe(1);
    now = new Date('2026-12-30T03:00:00Z');
    expect(limiter.consume('a', 'parse')?.used).toBe(1);
  });

  it('counts nothing when the limit is 0 [CA-05]', () => {
    const limiter = new DailyRateLimiter({ parse: 0 });
    expect(limiter.consume('a', 'parse')).toBeNull();
    expect(limiter.used('a', 'parse')).toBe(0);
  });
});

describe('InMemoryRateLimiter', () => {
  it('keeps chat and parse quotas apart [017 CA-07]', async () => {
    const counters = new DailyRateLimiter({ parse: 1, chat: 1 });
    const limiter: RateLimiter = new InMemoryRateLimiter(counters);
    expect((await limiter.consume('a', 'chat'))?.remaining).toBe(0);
    await expect(limiter.consume('a', 'chat')).rejects.toMatchObject({
      status: 429,
    });
    expect(counters.used('a', 'parse')).toBe(0);
    expect((await limiter.consume('a', 'parse'))?.used).toBe(1);
  });
});

describe('RateLimitGuard', () => {
  let t: TestApp;
  const post = (body: object) =>
    fetch(`${t.url}/limited`, {
      method: 'POST',
      headers: { ...t.auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  beforeAll(async () => {
    t = await createTestApp({
      controllers: [LimitedController],
      env: { AI_PARSE_DAILY_LIMIT: '1' },
    });
  });
  afterAll(() => t.close());

  it('answers 429 before validating once exhausted [CA-05]', async () => {
    const first = await post({ text: 'ok' });
    expect(first.status).toBe(201);
    expect(first.headers.get('x-ratelimit-limit')).toBe('1');
    expect(first.headers.get('x-ratelimit-remaining')).toBe('0');
    expect(first.headers.get('x-ratelimit-kind')).toBe('parse');

    const second = await post({});
    expect(second.headers.get('retry-after')).toBe('3600');
    expect(second.headers.get('x-ratelimit-limit')).toBe('1');
    expect(await readProblem(second)).toMatchObject({
      status: 429,
      detail:
        'Você atingiu o limite diário de interpretações (1: texto e foto). Tente novamente amanhã.',
      code: 'ai_daily_limit',
      limit: 1,
    });
  });
});
