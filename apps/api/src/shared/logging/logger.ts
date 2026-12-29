import type { IncomingMessage, ServerResponse } from 'node:http';
import { pino, type DestinationStream, type Logger } from 'pino';
import { pinoHttp, type HttpLogger } from 'pino-http';
import type { AppConfig } from '../config/config.js';
import { pathOf, REQUEST_ID_HEADER, resolveRequestId } from './request-id.js';

export type AppLogger = Logger;

export function createLogger(
  config: AppConfig,
  destination?: DestinationStream,
): AppLogger {
  const options = {
    level: config.logLevel,
    base: { service: 'estoque-inteligente-api' },
    // Rede de segurança: estes campos não deveriam chegar ao log.
    redact: {
      paths: ['password', 'token', 'authorization', '*.password', '*.token'],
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
export function createRequestLogger(logger: AppLogger): HttpLogger {
  const paths = new WeakMap<IncomingMessage, string>();

  const fields = (
    req: IncomingMessage,
    res: ServerResponse,
    durationMs: number,
  ) => ({
    method: req.method,
    route: paths.get(req),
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
      paths.set(req, pathOf(req.url));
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
