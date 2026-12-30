import {
  Catch,
  HttpException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { loggablePath, REQUEST_ID_HEADER } from '../logging/request-id.js';
import { ErrorReporter } from '../telemetry/error-reporter.js';
import { requestTrace, routeTemplate } from '../telemetry/http-tracing.js';
import { DomainErrorRegistry } from './domain-error.registry.js';
import { mapError } from './map-error.js';
import { ProblemException } from './problem-exception.js';
import { toProblemDetails } from './problem.js';

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  constructor(
    private readonly registry: DomainErrorRegistry,
    private readonly logger: PinoLogger,
    private readonly reporter: ErrorReporter,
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
      if (this.unexpected(error, body.status)) {
        const requestId = res.getHeader(REQUEST_ID_HEADER);
        this.reporter.report(error, {
          route: routeTemplate(req),
          method: req.method,
          requestId: typeof requestId === 'string' ? requestId : undefined,
          ...requestTrace(req),
        });
      }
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

  /** Falhas previstas, como IA indisponível, ficam só no log. */
  private unexpected(error: unknown, status: number): boolean {
    if (error instanceof ProblemException) return false;
    if (error instanceof HttpException) return status === 500;
    return !this.registry.resolve(error);
  }
}
