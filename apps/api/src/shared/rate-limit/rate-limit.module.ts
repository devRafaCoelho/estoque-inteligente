import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DailyRateLimiter } from './daily-rate-limiter.js';
import { InMemoryRateLimiter, RATE_LIMITER } from './rate-limiter.js';

@Global()
@Module({
  providers: [
    {
      provide: DailyRateLimiter,
      inject: [APP_CONFIG],
      useFactory: ({ ai }: AppConfig) =>
        new DailyRateLimiter({
          parse: ai.parseDailyLimit,
          chat: ai.chatDailyLimit,
        }),
    },
    {
      provide: RATE_LIMITER,
      inject: [DailyRateLimiter],
      useFactory: (counters: DailyRateLimiter) =>
        new InMemoryRateLimiter(counters),
    },
  ],
  exports: [DailyRateLimiter, RATE_LIMITER],
})
export class RateLimitModule {}
