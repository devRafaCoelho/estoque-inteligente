import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { InternalJobsAuth } from '../internal-jobs/internal-jobs.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { TokenIssuer } from './token-issuer.js';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        secret: config.jwtSecret,
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  providers: [
    {
      provide: InternalJobsAuth,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        new InternalJobsAuth(config.internalJobs),
    },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    TokenIssuer,
  ],
  exports: [TokenIssuer],
})
export class AuthModule {}
