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
  ai: {
    apiKey: string | null;
    baseUrl: string;
    model: string;
    /** Interpretações por pessoa e dia; 0 desliga o limite. */
    parseDailyLimit: number;
    /** Mensagens ao assistente por pessoa e dia; 0 desliga o limite. */
    chatDailyLimit: number;
  };
  uploadMaxMb: number;
  nf: { priorityStates: string[]; mockCollector: boolean };
  /** Sem nenhum dos dois, os jobs internos ficam desligados. */
  internalJobs: { secret: string | null; githubRepositoryId: string | null };
  /** Valores vazios desligam a exportação (ADR-0033). */
  telemetry: {
    otlpEndpoint: string | null;
    otlpHeaders: Record<string, string>;
    sentryDsn: string | null;
  };
  /** Chaves vazias desligam o Web Push. */
  vapid: { subject: string; publicKey: string; privateKey: string };
  /** JSON da conta de serviço do Firebase; vazio desliga o push nativo. */
  fcmServiceAccount: string;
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

const isHttpUrl = (value: string) =>
  URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol);

const isSentryDsn = (value: string) => {
  if (!isHttpUrl(value)) return false;
  const url = new URL(value);
  return /^[\w-]+$/.test(url.username) && /\/\d+$/.test(url.pathname);
};

/** Formato padrão do OpenTelemetry: `chave=valor,outra=valor`. */
function parseHeaders(value: string): Record<string, string> | null {
  const headers: Record<string, string> = {};
  for (const pair of value.split(',')) {
    if (!pair.trim()) continue;
    const eq = pair.indexOf('=');
    const name = pair.slice(0, eq).trim();
    if (eq < 1 || !/^[\w-]+$/.test(name)) return null;
    try {
      const decoded = decodeURIComponent(pair.slice(eq + 1).trim());
      new Headers({ [name]: decoded });
      headers[name] = decoded;
    } catch {
      return null;
    }
  }
  return headers;
}

const AI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/';
const AI_MODEL = 'gemini-flash-latest';

const integer = (min: number, max: number, fallback: number) =>
  z
    .string()
    .regex(/^[0-9]+$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(max))
    .default(fallback);

// `z.object` descarta variáveis desconhecidas, inclusive as que só o legado usava.
const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z
    .string()
    .regex(/^[0-9]+$/)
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
  AI_API_KEY: z.string().default(''),
  AI_BASE_URL: z
    .string()
    .default('')
    .transform((value) => value || AI_BASE_URL)
    .pipe(z.string().refine((value) => URL.canParse(value))),
  AI_MODEL: z
    .string()
    .default('')
    .transform((value) => value || AI_MODEL),
  AI_PARSE_DAILY_LIMIT: integer(0, Number.MAX_SAFE_INTEGER, 50),
  AI_CHAT_DAILY_LIMIT: integer(0, Number.MAX_SAFE_INTEGER, 40),
  UPLOAD_MAX_MB: integer(1, 20, 8),
  NF_PRIORITY_STATES: z
    .string()
    .min(1)
    .default('SP,MG,BA,RJ,PR')
    .transform((value) =>
      value
        .split(',')
        .map((state) => state.trim().toUpperCase())
        .filter(Boolean),
    ),
  NF_MOCK_COLLECTOR: z
    .stringbool({ truthy: ['true'], falsy: ['false'] })
    .default(false),
  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  VAPID_SUBJECT: z
    .string()
    .default('')
    .transform((value) => value || 'mailto:noreply@estoque-inteligente.local'),
  FCM_SERVICE_ACCOUNT: z.string().default(''),
  INTERNAL_JOBS_SECRET: z
    .union([z.literal(''), z.string().min(32)])
    .default(''),
  INTERNAL_JOBS_GITHUB_REPOSITORY_ID: z
    .string()
    .regex(/^[0-9]*$/)
    .default(''),
  OTEL_EXPORTER_OTLP_ENDPOINT: z
    .string()
    .refine((value) => value === '' || isHttpUrl(value))
    .default('')
    .transform((value) => value.replace(/\/+$/, '')),
  OTEL_EXPORTER_OTLP_HEADERS: z
    .string()
    .refine((value) => parseHeaders(value) !== null)
    .default(''),
  SENTRY_DSN: z
    .string()
    .refine((value) => value === '' || isSentryDsn(value))
    .default(''),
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
    ai: {
      apiKey: env.AI_API_KEY || null,
      baseUrl: env.AI_BASE_URL,
      model: env.AI_MODEL,
      parseDailyLimit: env.AI_PARSE_DAILY_LIMIT,
      chatDailyLimit: env.AI_CHAT_DAILY_LIMIT,
    },
    uploadMaxMb: env.UPLOAD_MAX_MB,
    nf: {
      priorityStates: env.NF_PRIORITY_STATES,
      mockCollector: env.NF_MOCK_COLLECTOR,
    },
    internalJobs: {
      secret: env.INTERNAL_JOBS_SECRET || null,
      githubRepositoryId: env.INTERNAL_JOBS_GITHUB_REPOSITORY_ID || null,
    },
    telemetry: {
      otlpEndpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT || null,
      otlpHeaders: parseHeaders(env.OTEL_EXPORTER_OTLP_HEADERS) ?? {},
      sentryDsn: env.SENTRY_DSN || null,
    },
    vapid: {
      subject: env.VAPID_SUBJECT,
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
    },
    fcmServiceAccount: env.FCM_SERVICE_ACCOUNT,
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
