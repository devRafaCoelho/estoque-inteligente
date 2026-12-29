import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  API_DIR,
  createDatabase,
  createLegacyDatabase,
  query,
} from './database.js';

const { setupDatabase } = (await import(
  pathToFileURL(path.resolve(API_DIR, '../../tools/db-setup.mjs')).href
)) as {
  setupDatabase(url: string, options: { built: boolean }): Promise<boolean>;
};

describe('db:setup', () => {
  it('adopts an old local database and keeps its data [CA-04]', async () => {
    const url = await createLegacyDatabase();
    await query(
      url,
      `INSERT INTO users (first_name, email) VALUES ('Ana', 'ana@example.com')`,
    );

    const adopted = await setupDatabase(url, { built: true });
    const adoptedAgain = await setupDatabase(url, { built: true });

    expect(adopted).toBe(true);
    expect(adoptedAgain).toBe(false);
    expect(await query(url, 'SELECT email FROM users')).toEqual([
      { email: 'ana@example.com' },
    ]);
  });

  it('migrates and seeds an empty database [CA-07]', async () => {
    const url = await createDatabase();

    await setupDatabase(url, { built: true });

    expect(
      await query(url, 'SELECT count(*)::int AS total FROM brazilian_states'),
    ).toEqual([{ total: 27 }]);
  });
});
