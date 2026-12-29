import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { householdFakes } from '../../../test/household-fakes.js';

describe('InviteService', () => {
  let f: ReturnType<typeof householdFakes>;
  let s: Awaited<ReturnType<typeof f.scenario>>;
  const invite = (email = s.outsider.email) =>
    f.inviteService.create(s.owner.id, s.id, email);
  const expire = () => {
    for (const row of f.invites) row.expiresAt = new Date(Date.now() - 1000);
  };

  beforeEach(async () => {
    f = householdFakes();
    s = await f.scenario();
  });

  it('creates an invite and stores only the token hash [CA-06]', async () => {
    const created = await invite('Outsider@Example.com');

    expect(created.invite.email).toBe(s.outsider.email);
    expect(created.token).toMatch(/^[a-f0-9]{64}$/);
    expect(created.inviteUrl).toBe(
      `https://app.test/conta-familiar/convite?token=${created.token}`,
    );
    expect(created.emailDelivered).toBe(true);
    expect(f.sender.sent[0]).toMatchObject({ to: s.outsider.email });
    expect(f.sender.sent[0]?.subject).toContain('owner Souza');
    expect(f.invites[0]?.tokenHash).toBe(
      createHash('sha256').update(created.token).digest('hex'),
    );
  });

  it('keeps the invite when the email fails', async () => {
    f.sender.failing = true;

    expect(await invite()).toMatchObject({
      emailDelivered: false,
      emailError: null,
    });
  });

  it('rejects invalid invitations [CA-06]', async () => {
    await invite();

    await expect(invite()).rejects.toMatchObject({ kind: 'conflict' });
    await expect(invite(s.owner.email)).rejects.toMatchObject({
      kind: 'invalid',
    });
    await expect(invite(s.member.email)).rejects.toMatchObject({
      kind: 'conflict',
    });
    await expect(
      f.inviteService.create(s.member.id, s.id, 'x@example.com'),
    ).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('replaces an expired invite', async () => {
    await invite();
    expire();

    await invite();

    expect(f.invites[0]?.revokedAt).not.toBeNull();
    expect((await f.inviteService.list(s.owner.id, s.id)).invites).toHaveLength(
      1,
    );
  });

  it('revokes an invite only once [CA-07]', async () => {
    const { invite: created } = await invite();
    const revoke = (who: string) =>
      f.inviteService.revoke(who, s.id, created.id);

    await expect(revoke(s.member.id)).rejects.toMatchObject({
      kind: 'forbidden',
    });
    expect(await revoke(s.owner.id)).toEqual({
      revoked: true,
      inviteId: created.id,
    });
    await expect(revoke(s.owner.id)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'Convite já foi cancelado',
    });
  });

  it('adds the invitee as a member once [CA-08]', async () => {
    const { token } = await invite();

    await expect(
      f.inviteService.accept(s.member.id, token),
    ).rejects.toMatchObject({ kind: 'forbidden' });
    const accepted = await f.inviteService.accept(s.outsider.id, token);

    expect(accepted.membership).toMatchObject({
      role: 'member',
      householdId: s.id,
    });
    await expect(
      f.inviteService.accept(s.outsider.id, token),
    ).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('rejects unknown, revoked and expired invites [CA-08]', async () => {
    const accept = (token: string) =>
      f.inviteService.accept(s.outsider.id, token);
    const revoked = await invite();
    await f.inviteService.revoke(s.owner.id, s.id, revoked.invite.id);
    const expired = await invite();
    expire();

    await expect(accept('a'.repeat(64))).rejects.toMatchObject({
      kind: 'not-found',
    });
    await expect(accept(revoked.token)).rejects.toMatchObject({
      kind: 'gone',
      message: 'Convite foi revogado',
    });
    await expect(accept(expired.token)).rejects.toMatchObject({
      kind: 'gone',
      message: 'Convite expirado',
    });
  });

  it('rejects an invitee who already has a household [CA-09]', async () => {
    const { token } = await invite();
    await f.service.create(s.outsider.id, 'Outra');

    await expect(
      f.inviteService.accept(s.outsider.id, token),
    ).rejects.toMatchObject({ kind: 'conflict' });
  });
});
