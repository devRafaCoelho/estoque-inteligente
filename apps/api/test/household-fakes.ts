import { randomUUID } from 'node:crypto';
import type { AccountSummary } from '../src/modules/account/account-directory.service.js';
import type {
  HouseholdRow,
  InviteRow,
  MemberRow,
} from '../src/modules/household/household.mapper.js';
import { HouseholdService } from '../src/modules/household/household.service.js';
import type { NewInvite } from '../src/modules/household/invite.repository.js';
import { InviteService } from '../src/modules/household/invite.service.js';
import { SafeEmail } from '../src/shared/email/safe-email.js';
import { InMemoryEmailSender } from './in-memory-email-sender.js';

/** Repositórios em memória para os testes unitários do módulo de casa. */
export function householdFakes() {
  const households = new Map<string, HouseholdRow>();
  let members: MemberRow[] = [];
  const invites: InviteRow[] = [];
  const accounts: AccountSummary[] = [];
  const attached: { userId: string; householdId: string }[] = [];
  const events: object[] = [];
  const lookups: string[][] = [];
  const sender = new InMemoryEmailSender();
  const logger = {
    info: (fields: object) => void events.push(fields),
    warn: (fields: object) => void events.push(fields),
  };
  const tx = { run: <T>(work: () => Promise<T>) => work() };

  const householdRepo = {
    create: async (data: { name: string; ownerUserId: string }) => {
      const row = {
        id: randomUUID(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      households.set(row.id, row);
      return row;
    },
    findById: async (id: string) => households.get(id) ?? null,
    findOwnedBy: async (userId: string) =>
      [...households.values()].find((h) => h.ownerUserId === userId) ?? null,
    rename: async (id: string, name: string) => {
      const row = households.get(id);
      if (row) row.name = name;
      return row ?? null;
    },
    delete: async (id: string) => {
      households.delete(id);
      members = members.filter((m) => m.householdId !== id);
    },
    lock: async (id: string) => households.has(id),
    lockUser: async () => {},
  };
  const memberRepo = {
    create: async (data: {
      householdId: string;
      userId: string;
      role: string;
    }) => {
      const row = { id: randomUUID(), joinedAt: new Date(), ...data };
      members.push(row);
      return row;
    },
    find: async (householdId: string, userId: string) =>
      members.find(
        (m) => m.householdId === householdId && m.userId === userId,
      ) ?? null,
    findByUser: async (userId: string) => {
      const row = members.find((m) => m.userId === userId);
      const household = row && households.get(row.householdId);
      return row && household ? { ...row, household } : null;
    },
    list: async (householdId: string) =>
      members.filter((m) => m.householdId === householdId),
    count: async (householdId: string) =>
      (await memberRepo.list(householdId)).length,
    remove: async (householdId: string, userId: string) => {
      members = members.filter(
        (m) => !(m.householdId === householdId && m.userId === userId),
      );
    },
  };
  const isOpen = (i: InviteRow) => !i.acceptedAt && !i.revokedAt;
  const isValid = (i: InviteRow) => isOpen(i) && i.expiresAt > new Date();
  const openFor = (householdId: string, email: string) =>
    invites.filter(
      (i) => i.householdId === householdId && i.email === email && isOpen(i),
    );
  const inviteRepo = {
    create: async (data: NewInvite) => {
      const row: InviteRow = {
        id: randomUUID(),
        acceptedAt: null,
        revokedAt: null,
        createdAt: new Date(),
        ...data,
      };
      invites.push(row);
      return row;
    },
    findById: async (id: string) => invites.find((i) => i.id === id) ?? null,
    findByHash: async (hash: string) =>
      invites.find((i) => i.tokenHash === hash) ?? null,
    findOpen: async (householdId: string, email: string) =>
      openFor(householdId, email)[0] ?? null,
    listPending: async (householdId: string) =>
      invites.filter((i) => i.householdId === householdId && isValid(i)),
    revokeOpen: async (householdId: string, email: string) => {
      for (const i of openFor(householdId, email)) i.revokedAt = new Date();
    },
    accept: async (id: string) => {
      const row = invites.find((i) => i.id === id && isValid(i));
      if (row) row.acceptedAt = new Date();
      return Boolean(row);
    },
    revoke: async (id: string) => {
      const row = invites.find((i) => i.id === id && isOpen(i));
      if (row) row.revokedAt = new Date();
      return Boolean(row);
    },
  };
  const directory = {
    findById: async (id: string) => accounts.find((a) => a.id === id) ?? null,
    findByEmail: async (email: string) =>
      accounts.find((a) => a.email === email) ?? null,
    findManyByIds: async (ids: string[]) => {
      lookups.push(ids);
      return accounts.filter((a) => ids.includes(a.id));
    },
  };

  const service = new HouseholdService(
    householdRepo,
    memberRepo,
    directory,
    [
      {
        attachSoloData: async (userId, householdId) =>
          void attached.push({ userId, householdId }),
      },
    ],
    tx,
    logger,
  );
  const inviteService = new InviteService(
    householdRepo,
    memberRepo,
    inviteRepo,
    directory,
    tx,
    new SafeEmail(sender, logger),
    { appUrl: 'https://app.test' },
    logger,
  );

  const addAccount = (name: string): AccountSummary => {
    const account = {
      id: randomUUID(),
      email: `${name}@example.com`,
      firstName: name,
      lastName: 'Souza',
      avatarUrl: null,
    };
    accounts.push(account);
    return account;
  };

  return {
    households,
    invites,
    attached,
    events,
    lookups,
    sender,
    memberRepo,
    service,
    inviteService,
    addAccount,
    /** Casa com dono, um membro e uma pessoa de fora. */
    async scenario() {
      const owner = addAccount('owner');
      const member = addAccount('member');
      const outsider = addAccount('outsider');
      const { household } = await service.create(owner.id, 'Casa');
      await memberRepo.create({
        householdId: household.id,
        userId: member.id,
        role: 'member',
      });
      return { owner, member, outsider, id: household.id };
    },
  };
}
