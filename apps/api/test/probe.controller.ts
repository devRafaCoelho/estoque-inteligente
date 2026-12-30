import {
  HealthResponseSchema,
  ProblemDetailsSchema,
  type ProblemDetails,
} from '@estoque/contracts';
import {
  Body,
  ConflictException,
  Controller,
  Get,
  Post,
  SerializeOptions,
} from '@nestjs/common';
import { expect } from 'vitest';
import { z } from 'zod';
import { Prisma } from '../src/generated/prisma/client.js';
import { ProblemException } from '../src/shared/errors/problem-exception.js';

export class ProbeDomainError extends Error {}

export const ProbeBodySchema = z.object({
  name: z.string().min(1),
  quantity: z.number().positive(),
});

/** Rotas que existem só nos testes. */
@Controller('probe')
export class ProbeController {
  @Get('conflict')
  conflict() {
    throw new ConflictException('Produto já cadastrado');
  }

  @Get('extensions')
  extensions() {
    throw new ProblemException({
      status: 422,
      detail: 'Estado não suportado',
      extensions: { code: 'NF_UNSUPPORTED', fallback: 'manual' },
    });
  }

  @Get('crash')
  crash() {
    throw new Error('SELECT secret FROM internal_table');
  }

  @Get('duplicate')
  duplicate() {
    throw new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on users_email_key',
      {
        code: 'P2002',
        clientVersion: '7.10.1',
      },
    );
  }

  @Get('domain')
  domain() {
    throw new ProbeDomainError('Entrada já confirmada');
  }

  @Post('items')
  create(
    @Body({ schema: ProbeBodySchema }) body: z.infer<typeof ProbeBodySchema>,
  ) {
    return body;
  }

  @Get('broken-response')
  @SerializeOptions({ schema: HealthResponseSchema })
  brokenResponse() {
    return { status: 'internal-state' };
  }
}

/** Confere o formato comum a todo erro e devolve o corpo. */
export async function readProblem(res: Response): Promise<ProblemDetails> {
  expect(res.headers.get('content-type')).toContain('application/problem+json');
  const raw: unknown = await res.json();
  const body = ProblemDetailsSchema.parse(raw);
  expect(body.status).toBe(res.status);
  // Recusa campos fora do contrato, como os antigos `error` e `details`.
  expect(raw).toEqual(body);
  return body;
}
