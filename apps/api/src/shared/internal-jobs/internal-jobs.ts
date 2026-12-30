import { createHash, timingSafeEqual } from 'node:crypto';
import {
  applyDecorators,
  ServiceUnavailableException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import {
  createRemoteJWKSet,
  jwtVerify,
  type JWTPayload,
  type JWTVerifyGetKey,
} from 'jose';
import type { AppConfig } from '../config/config.js';

export const IS_INTERNAL_JOB = 'isInternalJob';
export const GITHUB_ISSUER = 'https://token.actions.githubusercontent.com';
export const JOBS_AUDIENCE = 'estoque-inteligente-jobs';
const JOBS_REF = 'refs/heads/main';
const JOBS_WORKFLOW = '.github/workflows/jobs.yml';

/** Controller de jobs: o guard global exige credencial de job (ADR-0030). */
export const InternalJobs = () =>
  applyDecorators(SetMetadata(IS_INTERNAL_JOB, true), ApiExcludeController());

// Os resumos têm o mesmo tamanho, qualquer que seja a entrada.
const digest = (value: string) => createHash('sha256').update(value).digest();

export class InternalJobsAuth {
  constructor(
    private readonly config: AppConfig['internalJobs'],
    private readonly keys: JWTVerifyGetKey = createRemoteJWKSet(
      new URL(`${GITHUB_ISSUER}/.well-known/jwks`),
      { timeoutDuration: 10_000 },
    ),
  ) {}

  async authorize(header: string | undefined): Promise<void> {
    const { secret, githubRepositoryId } = this.config;
    if (!secret && !githubRepositoryId) {
      throw new ServiceUnavailableException('Jobs internos desativados');
    }
    const [scheme, token, extra] = (header ?? '').split(' ');
    if (scheme === 'Bearer' && token && extra === undefined) {
      if (secret && timingSafeEqual(digest(token), digest(secret))) return;
      if (githubRepositoryId && (await this.fromWorkflow(token))) return;
    }
    throw new UnauthorizedException('Credencial de job inválida');
  }

  private async fromWorkflow(token: string): Promise<boolean> {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, this.keys, {
        algorithms: ['RS256'],
        issuer: GITHUB_ISSUER,
        audience: JOBS_AUDIENCE,
        requiredClaims: ['exp'],
        clockTolerance: 30,
      }));
    } catch {
      return false;
    }
    return (
      payload.repository_id === this.config.githubRepositoryId &&
      payload.ref === JOBS_REF &&
      typeof payload.repository === 'string' &&
      payload.workflow_ref ===
        `${payload.repository}/${JOBS_WORKFLOW}@${JOBS_REF}`
    );
  }
}
