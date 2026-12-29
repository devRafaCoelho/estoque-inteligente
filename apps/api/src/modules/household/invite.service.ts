import { createHash, randomBytes } from 'node:crypto';
import type {
  HouseholdInviteCreatedResponse,
  HouseholdInviteListResponse,
  HouseholdInviteRevokeResponse,
  MyHouseholdResponse,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { SafeEmail } from '../../shared/email/safe-email.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { AccountDirectoryService } from '../account/account-directory.service.js';
import { logEvent, requireOwner } from './household.access.js';
import { inviteEmail } from './household.emails.js';
import {
  alreadyInHousehold,
  HouseholdError,
  householdNotFound,
  inviteAlreadyAccepted,
  inviteNotFound,
} from './household.errors.js';
import {
  MEMBER,
  toHousehold,
  toInvite,
  toMember,
  type InviteRow,
} from './household.mapper.js';
import { HouseholdRepository } from './household.repository.js';
import { InviteRepository } from './invite.repository.js';
import { MemberRepository } from './member.repository.js';

const TTL_DAYS = 7;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const normalizeEmail = (email: string | undefined) =>
  (email ?? '').trim().toLowerCase();
const isExpired = (invite: InviteRow) => invite.expiresAt <= new Date();

/** A ordem das verificações é a do legado; o web trata 409 e 410. */
function requireAcceptable(invite: InviteRow | null): InviteRow {
  if (!invite) throw inviteNotFound();
  if (invite.acceptedAt) throw inviteAlreadyAccepted();
  if (invite.revokedAt)
    throw new HouseholdError('gone', 'Convite foi revogado');
  if (isExpired(invite)) throw new HouseholdError('gone', 'Convite expirado');
  return invite;
}

@Injectable()
export class InviteService {
  constructor(
    @Inject(HouseholdRepository)
    private readonly households: Pick<
      HouseholdRepository,
      'findById' | 'lock' | 'lockUser'
    >,
    @Inject(MemberRepository)
    private readonly members: Pick<
      MemberRepository,
      'create' | 'find' | 'findByUser'
    >,
    @Inject(InviteRepository)
    private readonly invites: Pick<
      InviteRepository,
      | 'create'
      | 'findById'
      | 'findByHash'
      | 'findOpen'
      | 'listPending'
      | 'revokeOpen'
      | 'accept'
      | 'revoke'
    >,
    @Inject(AccountDirectoryService)
    private readonly accounts: Pick<
      AccountDirectoryService,
      'findById' | 'findByEmail'
    >,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(SafeEmail) private readonly email: Pick<SafeEmail, 'send'>,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'appUrl'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async create(
    userId: string,
    householdId: string,
    rawEmail: string,
  ): Promise<HouseholdInviteCreatedResponse> {
    const token = randomBytes(32).toString('hex');
    const email = normalizeEmail(rawEmail);

    const { invite, household, inviter, invitee } = await this.tx.run(
      async () => {
        await this.households.lock(householdId);
        await requireOwner(this.members, householdId, userId);
        if (!email.includes('@')) {
          throw new HouseholdError('invalid', 'Informe um e-mail válido');
        }
        const household = await this.households.findById(householdId);
        if (!household) throw householdNotFound();

        const inviter = await this.accounts.findById(userId);
        if (normalizeEmail(inviter?.email) === email) {
          throw new HouseholdError(
            'invalid',
            'Você não pode convidar a si mesmo',
          );
        }
        const invitee = await this.accounts.findByEmail(email);
        if (invitee && (await this.members.find(householdId, invitee.id))) {
          throw new HouseholdError(
            'conflict',
            'Este usuário já faz parte da conta familiar',
          );
        }

        const open = await this.invites.findOpen(householdId, email);
        if (open) {
          if (!isExpired(open)) {
            throw new HouseholdError(
              'conflict',
              'Já existe um convite pendente para este e-mail',
            );
          }
          await this.invites.revokeOpen(householdId, email);
        }

        const invite = await this.invites.create({
          householdId: household.id,
          email,
          invitedByUserId: userId,
          tokenHash: hashToken(token),
          role: MEMBER,
          expiresAt: new Date(Date.now() + TTL_DAYS * 86_400_000),
        });
        return { invite, household, inviter, invitee };
      },
    );

    logEvent(this.logger, 'household.invite_created', {
      householdId: household.id,
      inviteId: invite.id,
      userId,
    });
    const inviteUrl = `${this.config.appUrl}/conta-familiar/convite?token=${token}`;
    const inviterName = [inviter?.firstName, inviter?.lastName]
      .filter(Boolean)
      .join(' ')
      .trim();
    const { delivered } = await this.email.send(
      inviteEmail({
        to: email,
        inviteeFirstName: invitee?.firstName || null,
        inviterName: inviterName || 'Alguém',
        householdName: household.name,
        url: inviteUrl,
        ttlDays: TTL_DAYS,
      }),
    );

    return {
      invite: toInvite(invite),
      token,
      inviteUrl,
      emailDelivered: delivered,
      emailError: null,
    };
  }

  async list(
    userId: string,
    householdId: string,
  ): Promise<HouseholdInviteListResponse> {
    await requireOwner(this.members, householdId, userId);
    const rows = await this.invites.listPending(householdId);
    return { invites: rows.map(toInvite) };
  }

  async revoke(
    userId: string,
    householdId: string,
    inviteId: string,
  ): Promise<HouseholdInviteRevokeResponse> {
    await this.tx.run(async () => {
      await this.households.lock(householdId);
      const owner = await requireOwner(this.members, householdId, userId);
      const invite = await this.invites.findById(inviteId);
      if (!invite || invite.householdId !== owner.householdId) {
        throw inviteNotFound();
      }
      if (invite.acceptedAt) throw inviteAlreadyAccepted();
      if (invite.revokedAt) {
        throw new HouseholdError('conflict', 'Convite já foi cancelado');
      }
      if (!(await this.invites.revoke(invite.id))) throw inviteNotFound();
    });
    return { revoked: true, inviteId };
  }

  async accept(userId: string, token: string): Promise<MyHouseholdResponse> {
    const tokenHash = hashToken(token);
    const { invite, household, membership } = await this.tx.run(async () => {
      await this.households.lockUser(userId);
      const found = requireAcceptable(await this.invites.findByHash(tokenHash));
      await this.households.lock(found.householdId);
      // Relê depois do lock: o convite pode ter mudado na espera.
      const invite = requireAcceptable(await this.invites.findById(found.id));

      const account = await this.accounts.findById(userId);
      if (!account) {
        throw new HouseholdError('not-found', 'Usuário não encontrado');
      }
      if (normalizeEmail(account.email) !== normalizeEmail(invite.email)) {
        throw new HouseholdError(
          'forbidden',
          'Este convite foi enviado para outro e-mail',
        );
      }
      if (await this.members.findByUser(userId)) throw alreadyInHousehold();

      const household = await this.households.findById(invite.householdId);
      if (!household) throw inviteNotFound();
      if (!(await this.invites.accept(invite.id))) {
        throw new HouseholdError('gone', 'Convite expirado');
      }
      const membership = await this.members.create({
        householdId: invite.householdId,
        userId,
        role: invite.role || MEMBER,
      });
      return { invite, household, membership };
    });

    logEvent(this.logger, 'household.invite_accepted', {
      householdId: household.id,
      inviteId: invite.id,
      userId,
    });
    return {
      household: toHousehold(household),
      membership: toMember(membership),
    };
  }
}
