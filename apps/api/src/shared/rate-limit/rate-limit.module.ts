import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { DailyRateLimiter } from './daily-rate-limiter.js';

@Global()
@Module({
  providers: [
    {
      provide: DailyRateLimiter,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        new DailyRateLimiter({ parse: config.ai.parseDailyLimit }),
    },
  ],
  exports: [DailyRateLimiter],
})
export class RateLimitModule {}
