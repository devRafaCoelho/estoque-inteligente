import {
  applyDecorators,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import type { RequestWithUser } from '../auth/auth.decorators.js';
import { ProblemException } from '../errors/problem-exception.js';
import type { RateLimitKind } from './daily-rate-limiter.js';
import { RATE_LIMITER, type RateLimiter } from './rate-limiter.js';

const RATE_LIMIT_KIND = 'rateLimitKind';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(RATE_LIMITER) private readonly limiter: RateLimiter,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const kind = this.reflector.get<RateLimitKind>(
      RATE_LIMIT_KIND,
      context.getHandler(),
    );
    const http = context.switchToHttp();
    const { user } = http.getRequest<RequestWithUser>();
    if (!user) throw new UnauthorizedException('Token de autenticação ausente');
    const res = http.getResponse<Response>();
    try {
      const usage = await this.limiter.consume(user.id, kind);
      if (usage) {
        res.setHeader('X-RateLimit-Limit', String(usage.limit));
        res.setHeader('X-RateLimit-Remaining', String(usage.remaining));
        res.setHeader('X-RateLimit-Kind', kind);
      }
      return true;
    } catch (error) {
      if (error instanceof ProblemException) {
        const details = error.problem.details;
        if (details && !Array.isArray(details)) {
          res.setHeader('X-RateLimit-Limit', String(details.limit));
        }
        res.setHeader('X-RateLimit-Remaining', '0');
        res.setHeader('Retry-After', '3600');
      }
      throw error;
    }
  }
}

/** Consome a cota diária antes da validação do corpo e do upload. */
export const DailyLimit = (kind: RateLimitKind) =>
  applyDecorators(
    SetMetadata(RATE_LIMIT_KIND, kind),
    UseGuards(RateLimitGuard),
  );
