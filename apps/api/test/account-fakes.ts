import { randomUUID } from 'node:crypto';
import type { UserRow } from '../src/modules/account/account.mapper.js';
import type {
  AuthProvider,
  IdentityRow,
  NewIdentity,
} from '../src/modules/account/auth-identity.repository.js';
import { AuthService } from '../src/modules/account/auth.service.js';
import type {
  NewUser,
  UserChanges,
} from '../src/modules/account/user.repository.js';
import { SafeEmail } from '../src/shared/email/safe-email.js';
import { InMemoryEmailSender } from './in-memory-email-sender.js';

/** Repositórios em memória para os testes unitários do módulo de conta. */
export function accountFakes() {
  const users = new Map<string, UserRow>();
  const identities: IdentityRow[] = [];
  const preferences = new Set<string>();
  const events: object[] = [];
  const sender = new InMemoryEmailSender();
  const logger = {
    info: (fields: object) => void events.push(fields),
    warn: (fields: object) => void events.push(fields),
  };
  const get = (id: string) => {
    const user = users.get(id);
    if (!user) throw new Error('missing user');
    return user;
  };

  const userRepo = {
    findByEmail: async (email: string) =>
      [...users.values()].find((u) => u.email === email) ?? null,
    findById: async (id: string) => users.get(id) ?? null,
    create: async (data: NewUser) => {
      const row: UserRow = {
        id: randomUUID(),
        avatarUrl: null,
        status: 'active',
        phone: null,
        cpf: null,
        zipCode: null,
        street: null,
        streetNumber: null,
        complement: null,
        neighborhood: null,
        city: null,
        defaultState: null,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        ...data,
      };
      users.set(row.id, row);
      return row;
    },
    update: async (id: string, data: UserChanges) => {
      const row = { ...get(id), ...data };
      users.set(id, row);
      return row;
    },
    updatePassword: async (id: string, passwordHash: string) => {
      users.set(id, { ...get(id), passwordHash });
    },
    touchLastLogin: async (id: string) => {
      users.set(id, { ...get(id), lastLoginAt: new Date() });
    },
    lock: async () => {},
  };
  const identityRepo = {
    findByProvider: async (provider: AuthProvider, sub: string) =>
      identities.find(
        (i) => i.provider === provider && i.providerUserId === sub,
      ) ?? null,
    listProviders: async (userId: string): Promise<string[]> =>
      identities.filter((i) => i.userId === userId).map((i) => i.provider),
    create: async (data: NewIdentity) => {
      identities.push({
        id: randomUUID(),
        createdAt: new Date(),
        lastUsedAt: new Date(),
        ...data,
      });
    },
    ensureLocal: async (user: { id: string; email: string }) => {
      if (await identityRepo.findByProvider('local', user.id)) return;
      await identityRepo.create({
        userId: user.id,
        provider: 'local',
        providerUserId: user.id,
        email: user.email,
        emailVerified: false,
      });
    },
    touchLastUsed: async () => {},
  };
  const preferencesRepo = {
    createDefaults: async (userId: string) => void preferences.add(userId),
  };
  const hasher = {
    hash: async (password: string) => `hashed:${password}`,
    compare: async (password: string, hash: string) =>
      hash === `hashed:${password}`,
  };
  const tx = { run: <T>(work: () => Promise<T>) => work() };
  const email = new SafeEmail(sender, logger);
  const config = { appUrl: 'https://app.test' };
  const auth = new AuthService(
    userRepo,
    identityRepo,
    preferencesRepo,
    hasher,
    tx,
    { issue: (u) => `token:${u.id}` },
    email,
    config,
    logger,
  );

  return {
    users,
    identities,
    preferences,
    events,
    sender,
    logger,
    userRepo,
    identityRepo,
    preferencesRepo,
    hasher,
    tx,
    email,
    config,
    auth,
    addUser: (data: Partial<NewUser> = {}) =>
      userRepo.create({
        firstName: 'Ana',
        lastName: null,
        email: 'ana@example.com',
        passwordHash: 'hashed:Senha@1234',
        ...data,
      }),
    markDeleted: (id: string) =>
      void users.set(id, { ...get(id), status: 'deleted' }),
  };
}

export function resetTokenFrom(text: string | undefined): string {
  const token = /\/resetar-senha\?token=([a-f0-9]+)/.exec(text ?? '')?.[1];
  if (!token) throw new Error('Link de redefinição ausente.');
  return token;
}
