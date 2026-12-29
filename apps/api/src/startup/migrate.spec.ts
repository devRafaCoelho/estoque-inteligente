import { describe, expect, it } from 'vitest';
import { parseDirectDatabaseUrl } from '../shared/config/config.js';
import { pendingMigrations, type MigrationRecord } from './migrate.js';

const applied = (name: string): MigrationRecord => ({
  name,
  finished: true,
  rolledBack: false,
});

describe('parseDirectDatabaseUrl', () => {
  const pooled =
    'postgresql://u:p@ep-cool-1-pooler.us-west-2.aws.neon.tech/db?sslmode=verify-full';
  const direct =
    'postgresql://u:p@ep-cool-1.us-west-2.aws.neon.tech/db?sslmode=verify-full';

  it('derives the direct Neon URL [CA-12]', () => {
    expect(parseDirectDatabaseUrl({ DATABASE_URL: pooled })).toBe(direct);
  });

  it.each([direct, 'postgresql://u:p@my-pooler.example.com/db'])(
    'keeps %s unchanged [CA-12]',
    (url) => {
      expect(parseDirectDatabaseUrl({ DATABASE_URL: url })).toBe(url);
    },
  );

  it('prefers DIRECT_DATABASE_URL [CA-12]', () => {
    const other = 'postgresql://u:p@other/db';
    expect(
      parseDirectDatabaseUrl({
        DATABASE_URL: pooled,
        DIRECT_DATABASE_URL: other,
      }),
    ).toBe(other);
  });

  it('rejects an invalid DIRECT_DATABASE_URL', () => {
    expect(() =>
      parseDirectDatabaseUrl({
        DATABASE_URL: pooled,
        DIRECT_DATABASE_URL: 'x',
      }),
    ).toThrow('DIRECT_DATABASE_URL');
  });
});

describe('pendingMigrations', () => {
  it('applies everything to an empty database [CA-12]', () => {
    expect(
      pendingMigrations(['a', 'b'], { history: null, hasTables: false }),
    ).toEqual(['a', 'b']);
  });

  it('refuses a populated database without history [CA-12]', () => {
    expect(() =>
      pendingMigrations(['a'], { history: null, hasTables: true }),
    ).toThrow('migrate resolve');
  });

  it('lists only what is missing [CA-12]', () => {
    expect(pendingMigrations(['a', 'b'], { history: [applied('a')] })).toEqual([
      'b',
    ]);
    expect(
      pendingMigrations(['a'], { history: [applied('a'), applied('newer')] }),
    ).toEqual([]);
  });

  it('hands failed migrations to the CLI [CA-12]', () => {
    const failed = { name: 'x', finished: false, rolledBack: false };
    expect(
      pendingMigrations(['a'], { history: [applied('a'), failed] }),
    ).toEqual(['x']);
  });

  it('retries rolled back migrations [CA-12]', () => {
    const rolled = { name: 'a', finished: false, rolledBack: true };
    expect(pendingMigrations(['a'], { history: [rolled] })).toEqual(['a']);
  });
});
