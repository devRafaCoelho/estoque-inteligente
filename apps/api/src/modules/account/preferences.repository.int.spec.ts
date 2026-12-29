import { PreferencesSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { query } from '../../../test/database.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { toPreferences } from './account.mapper.js';
import { PreferencesRepository } from './preferences.repository.js';

describe('PreferencesRepository', () => {
  let db: TestDb;
  let repo: PreferencesRepository;

  beforeAll(async () => {
    db = await createTestDb();
    repo = new PreferencesRepository(db.tx);
  });
  afterAll(() => db.close());

  it('creates defaults idempotently [CA-13]', async () => {
    const { id } = await db.createUser();
    await Promise.all([repo.createDefaults(id), repo.createDefaults(id)]);

    const row = await repo.findByUser(id);

    expect(PreferencesSchema.parse(row && toPreferences(row))).toMatchObject({
      notifyLowStock: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      shoppingListViewMode: 'paper',
    });
  });

  it('round-trips quiet hours [CA-13]', async () => {
    const { id } = await db.createUser();
    await repo.createDefaults(id);

    await repo.update(id, { quietHoursStart: '23:30', pushEnabled: true });
    const row = await repo.findByUser(id);

    expect(row && toPreferences(row)).toMatchObject({
      quietHoursStart: '23:30',
      quietHoursEnd: '08:00',
      pushEnabled: true,
    });
    expect(
      await query(
        db.url,
        'SELECT quiet_hours_start::text AS t FROM user_preferences WHERE user_id = $1',
        [id],
      ),
    ).toEqual([{ t: '23:30:00' }]);
  });
});
