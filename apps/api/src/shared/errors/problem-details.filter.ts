import {
  Catch,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { loggablePath } from '../logging/request-id.js';
import { DomainErrorRegistry } from './domain-error.registry.js';
import { mapError } from './map-error.js';
import { toProblemDetails } from './problem.js';

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  constructor(
    private readonly registry: DomainErrorRegistry,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(ProblemDetailsFilter.name);
  }

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const body = toProblemDetails(
      mapError(error, this.registry),
      loggablePath(req.originalUrl),
    );

    if (body.status >= 500) {
      this.logger.error({ err: error }, 'Erro ao atender a requisição');
    }
    if (res.headersSent) {
      res.end();
      return;
    }
    res
      .status(body.status)
      .type('application/problem+json')
      .send(JSON.stringify(body));
  }
}
