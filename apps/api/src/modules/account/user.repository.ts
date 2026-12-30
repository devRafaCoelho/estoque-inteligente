import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import type { UserRow } from './account.mapper.js';

export interface NewUser {
  firstName: string;
  lastName: string | null;
  email: string;
  passwordHash: string | null;
  avatarUrl?: string | null;
  defaultState?: string | null;
}

export type UserChanges = Partial<
  Pick<
    UserRow,
    | 'firstName'
    | 'lastName'
    | 'avatarUrl'
    | 'phone'
    | 'cpf'
    | 'zipCode'
    | 'street'
    | 'streetNumber'
    | 'complement'
    | 'neighborhood'
    | 'city'
    | 'defaultState'
  >
>;

export interface AccountSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string | null;
  avatarUrl: string | null;
}

const SUMMARY = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
} as const;

const NOT_DELETED = { status: { not: 'deleted' } } as const;

@Injectable()
export class UserRepository {
  constructor(private readonly db: TransactionRunner) {}

  /** Inclui contas excluídas antes da anonimização existir. */
  findByEmail(email: string): Promise<UserRow | null> {
    return this.db.client.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<UserRow | null> {
    return this.db.client.user.findUnique({ where: { id } });
  }

  create(data: NewUser): Promise<UserRow> {
    return this.db.client.user.create({ data });
  }

  update(id: string, data: UserChanges): Promise<UserRow> {
    return this.db.client.user.update({ where: { id }, data });
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.db.client.user.update({ where: { id }, data: { passwordHash } });
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.db.client.user.update({
      where: { id },
      data: { lastLoginAt: new Date() },
    });
  }

  /** Mantém a linha para preservar o histórico e os dados da casa. */
  async anonymize(id: string): Promise<void> {
    const now = new Date();
    await this.db.client.user.update({
      where: { id },
      data: {
        firstName: 'Conta excluída',
        lastName: null,
        email: `deleted+${id}@anon.invalid`,
        passwordHash: null,
        avatarUrl: null,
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
        status: 'deleted',
        deletedAt: now,
        updatedAt: now,
      },
    });
  }

  /** Serializa operações concorrentes sobre a mesma conta. */
  async lock(id: string): Promise<void> {
    await this.db.client
      .$queryRaw`SELECT id FROM users WHERE id = ${id}::uuid FOR UPDATE`;
  }

  findSummary(
    where: { id: string } | { email: string },
  ): Promise<AccountSummary | null> {
    return this.db.client.user.findFirst({
      where: { ...where, ...NOT_DELETED },
      select: SUMMARY,
    });
  }

  async listActiveIds(opts: { digestOnly?: boolean } = {}): Promise<string[]> {
    const rows = await this.db.client.user.findMany({
      where: {
        status: 'active',
        ...(opts.digestOnly && {
          userPreferences: { is: { notifyEmailDigest: true } },
        }),
      },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    return rows.map((row) => row.id);
  }

  findSummaries(ids: string[]): Promise<AccountSummary[]> {
    return this.db.client.user.findMany({
      where: { id: { in: ids }, ...NOT_DELETED },
      select: SUMMARY,
    });
  }
}
