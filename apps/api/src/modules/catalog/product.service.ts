import type {
  ProductBatchError,
  ProductBatchResponse,
  ProductCreateRequest,
  ProductDeleteResponse,
  ProductDetail,
  ProductListQuery,
  ProductListResponse,
  ProductUpdateRequest,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { z } from 'zod';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import type { CatalogChangedEvent } from '../../shared/outbox/events.js';
import { Outbox } from '../../shared/outbox/outbox.js';
import {
  decodeCursor,
  DEFAULT_PAGE_SIZE,
  toPage,
} from '../../shared/pagination/cursor.js';
import {
  PRODUCT_LIST_CLEANUP,
  PRODUCT_STOCK,
  type ProductListCleanup,
  type ProductStock,
} from './catalog.collaborators.js';
import {
  CatalogError,
  invalidCursor,
  productNameTaken,
  productNotFound,
} from './catalog.errors.js';
import {
  toProduct,
  toProductDetail,
  type ProductRow,
} from './catalog.mapper.js';
import { ProductRepository } from './product.repository.js';

const PositionSchema = z.object({
  // O Postgres não aceita o caractere nulo em texto.
  name: z
    .string()
    .max(400)
    .refine((name) => !name.includes('\0')),
  id: z.string().refine(isUuid),
});

@Injectable()
export class ProductService {
  constructor(
    @Inject(ProductRepository)
    private readonly products: Pick<
      ProductRepository,
      | 'list'
      | 'findById'
      | 'idsNamed'
      | 'create'
      | 'update'
      | 'softDelete'
      | 'lockNames'
    >,
    @Inject(PRODUCT_STOCK) private readonly stock: ProductStock,
    @Inject(PRODUCT_LIST_CLEANUP) private readonly lists: ProductListCleanup,
    @Inject(Outbox) private readonly outbox: Pick<Outbox, 'add'>,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async list(
    scope: HouseholdScope,
    { limit, cursor, ...filters }: ProductListQuery,
  ): Promise<ProductListResponse> {
    if (limit === undefined && cursor === undefined) {
      const rows = await this.products.list(scope, filters);
      return { products: rows.map(toProduct) };
    }
    const after =
      cursor === undefined ? undefined : decodeCursor(cursor, PositionSchema);
    if (after === null) throw invalidCursor();
    const size = limit ?? DEFAULT_PAGE_SIZE;
    const rows = await this.products.list(scope, {
      ...filters,
      after,
      take: size + 1,
    });
    const { items, nextCursor } = toPage(rows, size, ({ name, id }) => ({
      name,
      id,
    }));
    return { products: items.map(toProduct), nextCursor };
  }

  async get(scope: HouseholdScope, id: string): Promise<ProductDetail> {
    return this.detail(scope, await this.require(scope, id));
  }

  async create(
    scope: HouseholdScope,
    input: ProductCreateRequest,
  ): Promise<ProductDetail> {
    const product = await this.insert(scope, input);
    this.logger.info(
      {
        event: 'catalog.product_created',
        productId: product.id,
        userId: scope.userId,
      },
      'catalog.product_created',
    );
    return product;
  }

  /** Cada item tem a própria transação; um recusado não impede os demais. */
  async createBatch(
    scope: HouseholdScope,
    inputs: ProductCreateRequest[],
  ): Promise<ProductBatchResponse> {
    const created: ProductDetail[] = [];
    const errors: ProductBatchError[] = [];
    const seen = new Set<string>();

    for (const [index, input] of inputs.entries()) {
      const reject = (error: string) =>
        errors.push({ index, name: input.name, error });
      const key = input.name.trim().toLowerCase();
      if (!key) {
        reject('Informe o nome');
        continue;
      }
      if (seen.has(key)) {
        reject('Nome duplicado nesta lista');
        continue;
      }
      seen.add(key);
      try {
        created.push(await this.insert(scope, input));
      } catch (error) {
        if (error instanceof CatalogError) {
          reject(error.message);
        } else {
          this.logger.warn(
            {
              event: 'catalog.batch_item_failed',
              userId: scope.userId,
              reason: error instanceof Error ? error.name : 'unknown',
            },
            'catalog.batch_item_failed',
          );
          reject('Erro ao criar produto');
        }
      }
    }

    this.logger.info(
      {
        event: 'catalog.batch_created',
        userId: scope.userId,
        createdCount: created.length,
        errorCount: errors.length,
      },
      'catalog.batch_created',
    );
    const [first] = errors;
    if (!created.length && first) {
      throw new CatalogError(
        'bad-request',
        first.error,
        errors.map((e) => ({ field: `products.${e.index}`, message: e.error })),
      );
    }
    await this.announceBatch(scope);
    return {
      created,
      errors,
      createdCount: created.length,
      errorCount: errors.length,
    };
  }

  async update(
    scope: HouseholdScope,
    id: string,
    { quantity, ...changes }: ProductUpdateRequest,
  ): Promise<ProductDetail> {
    const row = await this.tx.run(async () => {
      const current = await this.require(scope, id);
      if (quantity !== undefined) {
        await this.stock.correct(scope, current.id, quantity);
      }
      const updated = await this.products.update(scope, current.id, changes);
      if (!updated) throw productNotFound();
      return updated;
    });
    return this.detail(scope, row);
  }

  async remove(
    scope: HouseholdScope,
    id: string,
  ): Promise<ProductDeleteResponse> {
    const productId = await this.tx.run(async () => {
      const current = await this.require(scope, id);
      if (!(await this.products.softDelete(scope, current.id))) {
        throw productNotFound();
      }
      await this.lists.removeProduct(current.id);
      await this.publishChange(scope, 'product_removed');
      return current.id;
    });

    this.logger.info(
      { event: 'catalog.product_deleted', productId, userId: scope.userId },
      'catalog.product_deleted',
    );
    return { deleted: true, productId };
  }

  private insert(
    scope: HouseholdScope,
    { quantity, ...data }: ProductCreateRequest,
  ): Promise<ProductDetail> {
    return this.tx.run(async () => {
      await this.products.lockNames(scope);
      if ((await this.products.idsNamed(scope, data.name)).length) {
        throw productNameTaken();
      }
      const created = await this.products.create(scope, data);
      if (quantity <= 0) return toProductDetail(created, []);
      await this.stock.recordInitial(
        scope,
        { id: created.id, unit: data.unit },
        quantity,
      );
      // Como no legado, a resposta da criação não traz movimentações.
      return toProductDetail(await this.require(scope, created.id), []);
    });
  }

  private async require(
    scope: HouseholdScope,
    id: string,
  ): Promise<ProductRow> {
    const row = await this.products.findById(scope, id);
    if (!row) throw productNotFound();
    return row;
  }

  private async detail(
    scope: HouseholdScope,
    row: ProductRow,
  ): Promise<ProductDetail> {
    return toProductDetail(
      row,
      await this.stock.recentMovements(scope, row.id),
    );
  }

  private async publishChange(
    { userId, householdId }: HouseholdScope,
    reason: CatalogChangedEvent['reason'],
  ): Promise<void> {
    await this.outbox.add({
      type: 'CatalogChanged',
      userId,
      householdId,
      occurredAt: new Date().toISOString(),
      reason,
    });
  }

  /** Os produtos já foram gravados; falhar aqui não desfaz o lote. */
  private async announceBatch(scope: HouseholdScope): Promise<void> {
    try {
      await this.tx.run(() => this.publishChange(scope, 'batch_created'));
    } catch (error) {
      this.logger.warn(
        {
          event: 'catalog.event_failed',
          userId: scope.userId,
          reason: error instanceof Error ? error.name : 'unknown',
        },
        'catalog.event_failed',
      );
    }
  }
}
