import { beforeEach, describe, expect, it } from 'vitest';
import { householdFakes } from '../../../test/household-fakes.js';

const fails = (kind: string, message?: string) =>
  message ? { kind, message } : { kind };

describe('HouseholdService', () => {
  let f: ReturnType<typeof householdFakes>;
  beforeEach(() => {
    f = householdFakes();
  });

  it('makes the creator the owner and attaches solo data [CA-01]', async () => {
    const ana = f.addAccount('ana');

    const { household } = await f.service.create(ana.id, ' Família ');

    expect(household).toMatchObject({ name: 'Família', ownerUserId: ana.id });
    expect(f.attached).toEqual([{ userId: ana.id, householdId: household.id }]);
    expect((await f.service.getMine(ana.id)).membership).toMatchObject({
      role: 'owner',
      email: null,
    });
  });

  it('rejects a blank name', async () => {
    await expect(f.service.create('u', '  ')).rejects.toMatchObject(
      fails('invalid'),
    );
  });

  it('rejects a second household [CA-02]', async () => {
    const { owner, member } = await f.scenario();

    await expect(f.service.create(owner.id, 'Outra')).rejects.toMatchObject(
      fails('conflict', 'Você já é dono de uma conta familiar'),
    );
    await expect(f.service.create(member.id, 'Outra')).rejects.toMatchObject(
      fails('conflict', 'Você já faz parte de uma conta familiar'),
    );
  });

  it('returns nulls for someone without a household [CA-03]', async () => {
    expect(await f.service.getMine('nobody')).toEqual({
      household: null,
      membership: null,
    });
  });

  it('lets only the owner rename [CA-04]', async () => {
    const { owner, member, outsider, id } = await f.scenario();

    expect((await f.service.rename(owner.id, id, 'Lar')).household.name).toBe(
      'Lar',
    );
    for (const who of [member, outsider]) {
      await expect(f.service.rename(who.id, id, 'X1')).rejects.toMatchObject(
        fails('forbidden'),
      );
    }
  });

  it('lists members with a single account lookup [CA-05]', async () => {
    const { owner, member, outsider, id } = await f.scenario();

    const { members } = await f.service.listMembers(member.id, id);

    expect(members.map((m) => m.email)).toEqual([owner.email, member.email]);
    expect(f.lookups).toHaveLength(1);
    await expect(f.service.listMembers(outsider.id, id)).rejects.toMatchObject(
      fails('forbidden'),
    );
  });

  it('lets the owner remove a member [CA-10]', async () => {
    const { owner, member, outsider, id } = await f.scenario();

    await expect(
      f.service.removeMember(member.id, id, owner.id),
    ).rejects.toMatchObject(fails('forbidden'));
    await expect(
      f.service.removeMember(owner.id, id, owner.id),
    ).rejects.toMatchObject(fails('invalid'));
    await expect(
      f.service.removeMember(owner.id, id, outsider.id),
    ).rejects.toMatchObject(fails('not-found'));

    expect(await f.service.removeMember(owner.id, id, member.id)).toEqual({
      removed: true,
      userId: member.id,
    });
    expect((await f.service.getMine(member.id)).household).toBeNull();
  });

  it('applies the account deletion rules [CA-13, CA-14]', async () => {
    const { owner, member, outsider } = await f.scenario();

    await expect(
      f.service.leaveForAccountDeletion(owner.id),
    ).rejects.toMatchObject(fails('conflict'));
    await f.service.leaveForAccountDeletion(outsider.id);
    await f.service.leaveForAccountDeletion(member.id);
    expect(f.households.size).toBe(1);
    await f.service.leaveForAccountDeletion(owner.id);
    expect(f.households.size).toBe(0);
  });

  it('applies the leaving rules [CA-11]', async () => {
    const { owner, member, id } = await f.scenario();

    await expect(f.service.leave(owner.id, id)).rejects.toMatchObject(
      fails('invalid'),
    );
    expect(await f.service.leave(member.id, id)).toEqual({
      left: true,
      dissolved: false,
      householdId: id,
    });
    expect((await f.service.leave(owner.id, id)).dissolved).toBe(true);
    expect(f.households.size).toBe(0);
  });
});
