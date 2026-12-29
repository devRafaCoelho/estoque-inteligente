import { beforeEach, describe, expect, it } from 'vitest';
import { accountFakes, resetTokenFrom } from '../../../test/account-fakes.js';
import { PasswordResetService } from './password-reset.service.js';
import type { ResetTokenRow } from './password-reset.repository.js';

describe('PasswordResetService', () => {
  let f: ReturnType<typeof accountFakes>;
  let rows: ResetTokenRow[];
  let service: PasswordResetService;
  const isOpen = (r: ResetTokenRow) => !r.usedAt && r.expiresAt > new Date();
  const lastToken = () => resetTokenFrom(f.sender.sent.at(-1)?.text);

  beforeEach(() => {
    f = accountFakes();
    rows = [];
    const repo = {
      invalidateOpen: async (userId: string) => {
        for (const r of rows)
          if (r.userId === userId && isOpen(r)) r.usedAt = new Date();
      },
      create: async (
        data: Pick<ResetTokenRow, 'userId' | 'tokenHash' | 'expiresAt'>,
      ) => {
        rows.push({
          id: String(rows.length),
          usedAt: null,
          createdAt: new Date(),
          ...data,
        });
      },
      findValid: async (hash: string) =>
        rows.find((r) => r.tokenHash === hash && isOpen(r)) ?? null,
      consume: async (id: string) => {
        const r = rows.find((row) => row.id === id && isOpen(row));
        if (r) r.usedAt = new Date();
        return Boolean(r);
      },
    };
    service = new PasswordResetService(
      f.userRepo,
      f.identityRepo,
      repo,
      f.hasher,
      f.tx,
      f.email,
      f.config,
      f.logger,
    );
  });

  it('answers the same for known and unknown emails [CA-10]', async () => {
    await f.addUser();

    expect(await service.request('nobody@example.com')).toEqual({
      requested: true,
    });
    expect(f.sender.sent).toHaveLength(0);
    expect(await service.request('ana@example.com')).toEqual({
      requested: true,
    });
    expect(f.sender.sent[0]?.text).toContain(
      'https://app.test/resetar-senha?token=',
    );
    expect(rows[0]?.tokenHash).not.toBe(lastToken());
  });

  it('resets once and adds the local identity [CA-11]', async () => {
    await f.addUser({ passwordHash: null });
    await service.request('ana@example.com');
    const input = { token: lastToken(), password: 'Nova@12345' };

    expect(await service.reset(input)).toEqual({ reset: true });
    expect(f.identities[0]?.provider).toBe('local');
    await expect(service.reset(input)).rejects.toThrow(
      'Link de redefinição inválido ou expirado',
    );
  });

  it('reports a deleted account', async () => {
    const user = await f.addUser();
    await service.request(user.email);
    f.markDeleted(user.id);

    await expect(
      service.reset({ token: lastToken(), password: 'Nova@12345' }),
    ).rejects.toThrow('Conta não encontrada');
  });
});
