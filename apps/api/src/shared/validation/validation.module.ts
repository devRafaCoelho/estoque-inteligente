import type { FieldError } from '@estoque/contracts';
import {
  Module,
  StandardSchemaSerializerInterceptor,
  StandardSchemaValidationPipe,
  type StandardSchemaValidationPipeOptions,
} from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE, Reflector } from '@nestjs/core';
import { z } from 'zod';
import { ProblemException } from '../errors/problem-exception.js';

type Issues = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0];

// Limita o tamanho da resposta para entradas muito grandes.
const MAX_ERRORS = 100;

export function toValidationException(issues: Issues): ProblemException {
  const errors: FieldError[] = issues.slice(0, MAX_ERRORS).map((issue) => ({
    field: (issue.path ?? [])
      .map((part) => String(typeof part === 'object' ? part.key : part))
      .join('.'),
    message: issue.message,
  }));
  return new ProblemException({
    status: 422,
    detail: 'Dados inválidos',
    errors,
    details: errors.map(({ field, message }) =>
      field ? `${field}: ${message}` : message,
    ),
  });
}

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useFactory: () => {
        z.config(z.locales.ptBR());
        return new StandardSchemaValidationPipe({
          exceptionFactory: toValidationException,
        });
      },
    },
    {
      // Uma resposta fora do contrato lança `Error` e vira 500 no filtro.
      provide: APP_INTERCEPTOR,
      inject: [Reflector],
      useFactory: (reflector: Reflector) =>
        new StandardSchemaSerializerInterceptor(reflector),
    },
  ],
})
export class ValidationModule {}
