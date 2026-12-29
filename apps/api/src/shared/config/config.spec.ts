import { describe, expect, it } from 'vitest';
import { ConfigError, parseConfig } from './config.js';

const required = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5433/db',
  JWT_SECRET: 'secret',
};

function captureError(source: Record<string, string | undefined>) {
  try {
    parseConfig(source);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new Error('A configuração deveria ter sido recusada.');
}

describe('parseConfig', () => {
  it('returns typed values and defaults [CA-02]', () => {
    const config = parseConfig({ ...required, UNKNOWN: 'ignored' });

    expect(config).toEqual({
      env: 'development',
      port: 3001,
      databaseUrl: required.DATABASE_URL,
      jwtSecret: 'secret',
      jwtExpiration: '7d',
      appUrl: 'http://localhost:5173',
      googleClientId: null,
      appleClientId: null,
      emailPreviewDir: 'tmp/email-previews',
      corsOrigins: ['http://localhost:5173'],
      logLevel: 'info',
    });
  });

  it('reads session, OAuth and email settings [CA-08]', () => {
    const config = parseConfig({
      ...required,
      JWT_EXPIRATION: '2h',
      APP_URL: 'https://app.test/',
      GOOGLE_CLIENT_ID: 'google-id',
      APPLE_CLIENT_ID: '',
      EMAIL_PREVIEW_DIR: 'outbox',
    });

    expect(config).toMatchObject({
      jwtExpiration: '2h',
      appUrl: 'https://app.test',
      googleClientId: 'google-id',
      appleClientId: null,
      emailPreviewDir: 'outbox',
    });
  });

  it('parses the port and the list of origins [CA-02]', () => {
    const config = parseConfig({
      ...required,
      PORT: '8080',
      CORS_ORIGIN: 'http://a.test, https://b.test,',
    });

    expect(config.port).toBe(8080);
    expect(config.corsOrigins).toEqual(['http://a.test', 'https://b.test']);
  });

  it('names JWT_SECRET when it is missing [CA-02]', () => {
    const error = captureError({ DATABASE_URL: required.DATABASE_URL });

    expect(error.message).toContain('JWT_SECRET');
  });

  it.each(['not-a-url-s3cr3t', 'mysql://user:s3cr3t@localhost/db'])(
    'rejects DATABASE_URL %s without exposing its value [CA-02]',
    (value) => {
      const error = captureError({ ...required, DATABASE_URL: value });

      expect(error.message).toContain('DATABASE_URL');
      expect(error.message).not.toContain('s3cr3t');
    },
  );

  it.each(['0', '70000', 'abc', ''])('rejects port "%s" [CA-02]', (port) => {
    const error = captureError({ ...required, PORT: port });

    expect(error.variables).toEqual(['PORT']);
  });

  it('maps the legacy http log level to debug [CA-02]', () => {
    const config = parseConfig({ ...required, LOG_LEVEL: 'http' });

    expect(config.logLevel).toBe('debug');
  });
});
