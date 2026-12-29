import { z } from 'zod';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

export interface AppConfig {
  env: 'development' | 'production' | 'test';
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  /** Validade da sessão no formato do jsonwebtoken (ex.: `7d`). */
  jwtExpiration: string;
  /** URL pública do web, sem barra final. */
  appUrl: string;
  googleClientId: string | null;
  appleClientId: string | null;
  emailPreviewDir: string;
  corsOrigins: string[];
  logLevel: LogLevel;
}

/** Token de injeção da configuração validada. */
export const APP_CONFIG = Symbol('APP_CONFIG');

const isPostgresUrl = (value: string) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    ['postgres:', 'postgresql:'].includes(url.protocol) && url.hostname !== ''
  );
};

// `z.object` descarta variáveis desconhecidas, usadas só pelo legado.
const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535))
    .default(3001),
  DATABASE_URL: z.string().refine(isPostgresUrl),
  JWT_SECRET: z.string().min(1),
  JWT_EXPIRATION: z.string().min(1).default('7d'),
  APP_URL: z
    .string()
    .refine((value) => URL.canParse(value))
    .default('http://localhost:5173')
    .transform((value) => value.replace(/\/+$/, '')),
  GOOGLE_CLIENT_ID: z.string().default(''),
  APPLE_CLIENT_ID: z.string().default(''),
  EMAIL_PREVIEW_DIR: z.string().min(1).default('tmp/email-previews'),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  LOG_LEVEL: z
    .enum(['error', 'warn', 'info', 'http', 'debug'])
    .default('info')
    .transform((level): LogLevel => (level === 'http' ? 'debug' : level)),
});

export class ConfigError extends Error {
  constructor(readonly variables: string[]) {
    // Só os nomes: os valores podem ser segredos.
    super(`Configuração inválida: ${variables.join(', ')}`);
    this.name = 'ConfigError';
  }
}

export function parseConfig(
  source: Record<string, string | undefined>,
): AppConfig {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => String(issue.path[0]));
    throw new ConfigError([...new Set(names)]);
  }
  const env = result.data;
  return Object.freeze({
    env: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET,
    jwtExpiration: env.JWT_EXPIRATION,
    appUrl: env.APP_URL,
    googleClientId: env.GOOGLE_CLIENT_ID || null,
    appleClientId: env.APPLE_CLIENT_ID || null,
    emailPreviewDir: env.EMAIL_PREVIEW_DIR,
    corsOrigins: env.CORS_ORIGIN,
    logLevel: env.LOG_LEVEL,
  });
}

export function parseDatabaseUrl(
  source: Record<string, string | undefined>,
): string {
  const result = EnvSchema.shape.DATABASE_URL.safeParse(source.DATABASE_URL);
  if (!result.success) throw new ConfigError(['DATABASE_URL']);
  return result.data;
}

/** Conexão sem pooler, exigida pelas migrations. */
export function parseDirectDatabaseUrl(
  source: Record<string, string | undefined>,
): string {
  const explicit = source.DIRECT_DATABASE_URL;
  if (explicit) {
    if (!isPostgresUrl(explicit))
      throw new ConfigError(['DIRECT_DATABASE_URL']);
    return explicit;
  }
  const value = parseDatabaseUrl(source);
  const url = new URL(value);
  if (!url.hostname.endsWith('.neon.tech')) return value;
  const [endpoint = '', ...domain] = url.hostname.split('.');
  if (!endpoint.endsWith('-pooler')) return value;
  url.hostname = [endpoint.slice(0, -'-pooler'.length), ...domain].join('.');
  return url.href;
}
