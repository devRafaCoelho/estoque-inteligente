import { createHash, randomBytes } from 'node:crypto';
import type {
  SharedShoppingItemResponse,
  SharedShoppingList,
  ShoppingShareCreateResponse,
  ShoppingShareListResponse,
  ShoppingShareRevokeResponse,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from '../../shared/household-scope/household-scope.resolver.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import type { AccountDeletionHook } from '../account/account-deletion.hook.js';
import {
  ShoppingListRepository,
  type ListRow,
} from './shopping-list.repository.js';
import { ShoppingProducts } from './shopping-products.js';
import { ShoppingShareRepository } from './shopping-share.repository.js';
import {
  alreadyRevoked,
  cannotRevoke,
  cannotShare,
  inactiveList,
  invalidLink,
  invalidToken,
  noListToShare,
  sharedItemNotFound,
  shareNotFound,
} from './shopping.errors.js';
import { toSharedDto } from './shopping.mapper.js';

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Mesmo formato do legado, para que links antigos continuem valendo.
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class ShoppingShareService implements AccountDeletionHook {
  constructor(
    @Inject(ShoppingShareRepository)
    private readonly shares: ShoppingShareRepository,
    @Inject(ShoppingListRepository)
    private readonly lists: ShoppingListRepository,
    @Inject(ShoppingProducts) private readonly products: ShoppingProducts,
    @Inject(HOUSEHOLD_SCOPE_RESOLVER)
    private readonly scopes: HouseholdScopeResolver,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async create(scope: HouseholdScope): Promise<ShoppingShareCreateResponse> {
    const list = await this.lists.findActive(scope);
    if (!list) throw noListToShare();
    if (list.userId !== scope.userId && !(await this.scopes.isOwner(scope))) {
      throw cannotShare();
    }
    const token = randomBytes(32).toString('hex');
    const share = await this.shares.create({
      listId: list.id,
      userId: scope.userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + TTL_MS),
    });
    this.log('shopping.share_created', share.id, scope.userId);
    return {
      shareId: share.id,
      token,
      expiresAt: share.expiresAt.toISOString(),
      listId: list.id,
    };
  }

  async list(scope: HouseholdScope): Promise<ShoppingShareListResponse> {
    const list = await this.lists.findActive(scope);
    const rows = list ? await this.shares.listValid(scope.userId, list.id) : [];
    return {
      shares: rows.map((r) => ({
        shareId: r.id,
        expiresAt: r.expiresAt.toISOString(),
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async revoke(
    userId: string,
    shareId: string,
  ): Promise<ShoppingShareRevokeResponse> {
    const share = await this.shares.findById(shareId);
    if (!share) throw shareNotFound();
    if (share.userId !== userId) throw cannotRevoke();
    if (share.revokedAt || !(await this.shares.revoke(share.id))) {
      throw alreadyRevoked();
    }
    this.log('shopping.share_revoked', share.id, userId);
    return { revoked: true, shareId: share.id };
  }

  beforeDelete(userId: string): Promise<void> {
    return this.shares.revokeAllOf(userId);
  }

  async view(token: string): Promise<SharedShoppingList> {
    const { list, scope } = await this.open(token);
    return this.render(scope, list);
  }

  async check(
    token: string,
    itemId: string,
    checked: boolean,
  ): Promise<SharedShoppingItemResponse> {
    const { list, scope } = await this.open(token);
    const id = await this.tx.run(async () => {
      await this.lists.lock(list.id);
      const item = await this.lists.findItem(list.id, itemId);
      if (!item) throw sharedItemNotFound();
      await this.lists.updateItem(item.id, { checked });
      return item.id;
    });
    const shared = await this.render(scope, list);
    return {
      list: shared,
      item: shared.items.find((i) => i.id === id) ?? null,
    };
  }

  private async open(token: string) {
    if (token.length < 8) throw invalidToken();
    const share = await this.shares.findValid(hashToken(token));
    if (!share) throw invalidLink();
    const list = await this.lists.findById(share.listId);
    if (!list) throw invalidLink();
    // O link vale enquanto quem o criou ainda alcança a lista.
    const scope = await this.scopes.resolve(share.userId);
    const reachable = list.householdId
      ? scope.householdId === list.householdId
      : !scope.householdId && list.userId === share.userId;
    if (!reachable) throw invalidLink();
    if (list.status !== 'active') throw inactiveList();
    return { list, scope };
  }

  private async render(scope: HouseholdScope, list: ListRow) {
    const items = await this.lists.items(list.id);
    return toSharedDto(list, items, await this.products.estimate(scope, items));
  }

  private log(event: string, shareId: string, userId: string) {
    this.logger.info({ event, shareId, userId }, event);
  }
}
