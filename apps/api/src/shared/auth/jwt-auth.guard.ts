import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { z } from 'zod';
import {
  InternalJobsAuth,
  IS_INTERNAL_JOB,
} from '../internal-jobs/internal-jobs.js';
import { IS_PUBLIC, type RequestWithUser } from './auth.decorators.js';

const PayloadSchema = z.object({ sub: z.string().min(1), email: z.string() });

/** Aceita os tokens emitidos pela API legada, sem consultar o banco. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly jobs: InternalJobsAuth,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isJob = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_INTERNAL_JOB,
      [context.getHandler(), context.getClass()],
    );
    if (isJob) {
      const req = context.switchToHttp().getRequest<RequestWithUser>();
      await this.jobs.authorize(req.headers.authorization);
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Token de autenticação ausente');
    }

    try {
      const payload = PayloadSchema.parse(
        await this.jwt.verifyAsync(token, { algorithms: ['HS256'] }),
      );
      req.user = { id: payload.sub, email: payload.email };
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }
    return true;
  }
}
