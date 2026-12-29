import type {
  HouseholdLeaveResponse,
  HouseholdMemberListResponse,
  HouseholdMemberRemoveResponse,
  HouseholdResponse,
  MyHouseholdResponse,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { AccountDirectoryService } from '../account/account-directory.service.js';
import {
  HOUSEHOLD_DATA_ATTACHERS,
  type HouseholdDataAttacher,
} from './household-data.attacher.js';
import { logEvent, requireMember, requireOwner } from './household.access.js';
import {
  alreadyInHousehold,
  HouseholdError,
  householdNotFound,
} from './household.errors.js';
import { OWNER, toHousehold, toMember } from './household.mapper.js';
import { HouseholdRepository } from './household.repository.js';
import { MemberRepository } from './member.repository.js';

function requireName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new HouseholdError('invalid', 'Informe o nome da conta familiar');
  }
  return trimmed;
}

@Injectable()
export class HouseholdService {
  constructor(
    @Inject(HouseholdRepository)
    private readonly households: Pick<
      HouseholdRepository,
      'create' | 'findOwnedBy' | 'rename' | 'delete' | 'lock' | 'lockUser'
    >,
    @Inject(MemberRepository)
    private readonly members: Pick<
      MemberRepository,
      'create' | 'find' | 'findByUser' | 'list' | 'count' | 'remove'
    >,
    @Inject(AccountDirectoryService)
    private readonly accounts: Pick<
      AccountDirectoryService,
      'findById' | 'findManyByIds'
    >,
    @Inject(HOUSEHOLD_DATA_ATTACHERS)
    private readonly attachers: HouseholdDataAttacher[],
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async create(userId: string, name: string): Promise<HouseholdResponse> {
    const trimmed = requireName(name);
    const household = await this.tx.run(async () => {
      await this.households.lockUser(userId);
      // Um token ainda válido de conta excluída não cria casa.
      if (!(await this.accounts.findById(userId))) {
        throw new HouseholdError('not-found', 'Usuário não encontrado');
      }
      if (await this.households.findOwnedBy(userId)) {
        throw new HouseholdError(
          'conflict',
          'Você já é dono de uma conta familiar',
        );
      }
      if (await this.members.findByUser(userId)) throw alreadyInHousehold();

      const created = await this.households.create({
        name: trimmed,
        ownerUserId: userId,
      });
      await this.members.create({
        householdId: created.id,
        userId,
        role: OWNER,
      });
      for (const attacher of this.attachers) {
        await attacher.attachSoloData(userId, created.id);
      }
      return created;
    });

    logEvent(this.logger, 'household.created', {
      householdId: household.id,
      userId,
    });
    return { household: toHousehold(household) };
  }

  async getMine(userId: string): Promise<MyHouseholdResponse> {
    const membership = await this.members.findByUser(userId);
    if (!membership) return { household: null, membership: null };
    return {
      household: toHousehold(membership.household),
      membership: toMember(membership),
    };
  }

  async rename(
    userId: string,
    householdId: string,
    name: string,
  ): Promise<HouseholdResponse> {
    await requireOwner(this.members, householdId, userId);
    const household = await this.households.rename(
      householdId,
      requireName(name),
    );
    if (!household) throw householdNotFound();
    return { household: toHousehold(household) };
  }

  async listMembers(
    userId: string,
    householdId: string,
  ): Promise<HouseholdMemberListResponse> {
    await requireMember(this.members, householdId, userId);
    const rows = await this.members.list(householdId);
    const accounts = await this.accounts.findManyByIds(
      rows.map((row) => row.userId),
    );
    const byId = new Map(accounts.map((account) => [account.id, account]));
    return {
      members: rows.map((row) => toMember(row, byId.get(row.userId))),
    };
  }

  async removeMember(
    userId: string,
    householdId: string,
    targetId: string,
  ): Promise<HouseholdMemberRemoveResponse> {
    const target = await this.tx.run(async () => {
      await this.households.lock(householdId);
      const actor = await requireOwner(this.members, householdId, userId);
      if (actor.userId === targetId.toLowerCase()) {
        throw new HouseholdError(
          'invalid',
          'O dono não pode remover a si mesmo',
        );
      }
      const found = await this.members.find(householdId, targetId);
      if (!found)
        throw new HouseholdError('not-found', 'Membro não encontrado');
      if (found.role === OWNER) {
        throw new HouseholdError(
          'invalid',
          'Não é possível remover o dono da conta familiar',
        );
      }
      await this.members.remove(householdId, found.userId);
      return found;
    });

    logEvent(this.logger, 'household.member_removed', {
      householdId: target.householdId,
      userId: target.userId,
      actorId: userId,
    });
    return { removed: true, userId: targetId };
  }

  /** Encerra o vínculo na transação de exclusão da conta. */
  async leaveForAccountDeletion(userId: string): Promise<void> {
    await this.households.lockUser(userId);
    const found = await this.members.findByUser(userId);
    if (!found) return;
    const id = found.householdId;
    await this.households.lock(id);
    const membership = await this.members.find(id, userId);
    if (!membership) return;

    if (membership.role !== OWNER) {
      await this.members.remove(id, userId);
      logEvent(this.logger, 'household.left', { householdId: id, userId });
      return;
    }
    if ((await this.members.count(id)) > 1) {
      throw new HouseholdError(
        'conflict',
        'Não é possível excluir a conta sendo dono de uma família com outros membros. Remova os membros ou saia da conta familiar primeiro.',
      );
    }
    await this.households.delete(id);
    logEvent(this.logger, 'household.dissolved', { householdId: id, userId });
  }

  async leave(
    userId: string,
    householdId: string,
  ): Promise<HouseholdLeaveResponse> {
    const { id, dissolved } = await this.tx.run(async () => {
      await this.households.lock(householdId);
      const membership = await requireMember(this.members, householdId, userId);
      const id = membership.householdId;
      if (membership.role !== OWNER) {
        await this.members.remove(id, userId);
        return { id, dissolved: false };
      }
      if ((await this.members.count(id)) > 1) {
        throw new HouseholdError(
          'invalid',
          'O dono não pode sair enquanto houver outros membros. Remova os membros ou transfira a conta antes.',
        );
      }
      await this.households.delete(id);
      return { id, dissolved: true };
    });

    logEvent(
      this.logger,
      dissolved ? 'household.dissolved' : 'household.left',
      { householdId: id, userId },
    );
    return { left: true, dissolved, householdId };
  }
}
