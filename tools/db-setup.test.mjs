import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assertLocalDatabase, setupDatabase } from './db-setup.mjs';

describe('db-setup', () => {
  for (const host of ['localhost', '127.0.0.1']) {
    it(`accepts ${host}`, () => {
      assert.doesNotThrow(() =>
        assertLocalDatabase(`postgresql://u:p@${host}:5433/db`),
      );
    });
  }

  const refused = {
    'a Neon URL': 'postgresql://u:secret@ep-x-pooler.aws.neon.tech/db',
    'a lookalike host': 'postgresql://u:secret@localhost.example.com/db',
    'a host override in the query':
      'postgresql://u:secret@localhost/db?host=db.example.com',
  };
  for (const [name, url] of Object.entries(refused)) {
    it(`refuses ${name} before connecting [CA-08]`, async () => {
      await assert.rejects(setupDatabase(url), (error) => {
        assert.match(error.message, /Recusado/);
        assert.doesNotMatch(error.message, /secret/);
        return true;
      });
    });
  }

  it('refuses a missing URL', () => {
    assert.throws(() => assertLocalDatabase(undefined), /DATABASE_URL/);
  });

  it('refuses a non-postgres URL', () => {
    assert.throws(() => assertLocalDatabase('http://localhost/db'));
  });
});
