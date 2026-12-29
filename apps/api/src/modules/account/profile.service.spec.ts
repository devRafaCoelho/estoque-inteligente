import { beforeEach, describe, expect, it } from 'vitest';
import { accountFakes } from '../../../test/account-fakes.js';
import { ProfileService } from './profile.service.js';

describe('ProfileService', () => {
  let f: ReturnType<typeof accountFakes>;
  let service: ProfileService;

  beforeEach(() => {
    f = accountFakes();
    const preferences = {
      ...f.preferencesRepo,
      findByUser: async () => null,
      update: () => Promise.reject(new Error('unused')),
    };
    service = new ProfileService(
      f.userRepo,
      f.identityRepo,
      preferences,
      { hasAny: async () => false },
      f.hasher,
      f.tx,
    );
  });

  it('normalizes profile fields and keeps the omitted ones [CA-12]', async () => {
    const user = await f.addUser({
      lastName: 'Souza',
      avatarUrl: 'https://img.test/a',
    });

    const updated = await service.update(user.id, {
      cpf: '123.456.789-09',
      lastName: '',
      defaultState: 'rj',
    });

    expect(updated).toMatchObject({
      cpf: '12345678909',
      lastName: null,
      defaultState: 'RJ',
      avatarUrl: 'https://img.test/a',
    });
  });

  it('refuses to update a deleted account', async () => {
    const user = await f.addUser();
    f.markDeleted(user.id);

    await expect(service.update(user.id, { city: 'Recife' })).rejects.toThrow(
      'Usuário não encontrado',
    );
  });

  it('requires the current password only when there is one [CA-14]', async () => {
    const local = await f.addUser();
    const social = await f.addUser({
      email: 's@example.com',
      passwordHash: null,
    });

    await expect(
      service.changePassword(local.id, {
        currentPassword: 'x',
        newPassword: 'Nova@12345',
      }),
    ).rejects.toThrow('Senha atual incorreta');
    await service.changePassword(social.id, { newPassword: 'Nova@12345' });
    expect(await f.identityRepo.listProviders(social.id)).toEqual(['local']);
  });
});
