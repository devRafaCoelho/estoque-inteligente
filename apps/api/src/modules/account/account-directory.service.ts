import { Injectable } from '@nestjs/common';
import { normalizeEmail } from './normalize.js';
import { UserRepository, type AccountSummary } from './user.repository.js';

export type { AccountSummary };

/** Serviço público do módulo para consulta de contas ativas. */
@Injectable()
export class AccountDirectoryService {
  constructor(private readonly users: UserRepository) {}

  findById(id: string): Promise<AccountSummary | null> {
    return this.users.findSummary({ id });
  }

  findByEmail(email: string): Promise<AccountSummary | null> {
    return this.users.findSummary({ email: normalizeEmail(email) });
  }

  async findManyByIds(ids: string[]): Promise<AccountSummary[]> {
    return ids.length ? this.users.findSummaries(ids) : [];
  }
}
