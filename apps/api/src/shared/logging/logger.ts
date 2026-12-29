import type { IncomingMessage, ServerResponse } from 'node:http';
import { pino, type DestinationStream, type Logger } from 'pino';
import { pinoHttp, type HttpLogger } from 'pino-http';
import type { AppConfig } from '../config/config.js';
import {
  loggablePath,
  pathOf,
  REQUEST_ID_HEADER,
  resolveRequestId,
} from './request-id.js';

export type AppLogger = Logger;

/** Aplicação que atende a requisição no processo único. */
export type Upstream = 'nest' | 'legacy';

const REDACTED = [
  'password',
  'token',
  'idToken',
  'newPassword',
  'currentPassword',
  'passwordHash',
];

export function createLogger(
  config: AppConfig,
  destination?: DestinationStream,
): AppLogger {
  const options = {
    level: config.logLevel,
    base: { service: 'estoque-inteligente-api' },
    // Rede de segurança: estes campos não deveriam chegar ao log.
    redact: {
      paths: ['authorization', ...REDACTED.flatMap((key) => [key, `*.${key}`])],
      remove: true,
    },
  };
  if (destination) return pino(options, destination);
  if (config.env === 'development') {
    return pino({
      ...options,
      transport: { target: 'pino-pretty', options: { colorize: true } },
    });
  }
  return pino(options);
}

/** Um log por requisição, só com os campos permitidos. */
export function createRequestLogger(
  logger: AppLogger,
  upstreamOf: (req: IncomingMessage) => Upstream = () => 'nest',
): HttpLogger {
  const origins = new WeakMap<
    IncomingMessage,
    { route: string; upstream: Upstream }
  >();

  const fields = (
    req: IncomingMessage,
    res: ServerResponse,
    durationMs: number,
  ) => ({
    method: req.method,
    ...origins.get(req),
    status: res.statusCode,
    durationMs,
    userId:
      (req as IncomingMessage & { user?: { id?: string } }).user?.id ?? null,
  });

  return pinoHttp({
    logger,
    quietReqLogger: true,
    autoLogging: {
      ignore: (req) => /^\/health\/?$/i.test(pathOf(req.url)),
    },
    quietResLogger: true,
    customAttributeKeys: { reqId: 'requestId', responseTime: 'durationMs' },
    genReqId: (req, res) => {
      const id = resolveRequestId(req.headers['x-request-id']);
      // O Express altera `req.url` dentro dos roteadores.
      origins.set(req, {
        route: loggablePath(req.url),
        upstream: upstreamOf(req),
      });
      res.setHeader(REQUEST_ID_HEADER, id);
      return id;
    },
    customLogLevel: (_req, res) => (res.statusCode >= 500 ? 'error' : 'info'),
    customSuccessObject: (req, res, value: { durationMs: number }) =>
      fields(req, res, value.durationMs),
    customErrorObject: (req, res, _error, value: { durationMs: number }) =>
      fields(req, res, value.durationMs),
  });
}

/** Recorte do logger usado pelos serviços; aceita `PinoLogger` e `pino`. */
export interface EventLogger {
  info(fields: object, message: string): void;
  warn(fields: object, message: string): void;
}
