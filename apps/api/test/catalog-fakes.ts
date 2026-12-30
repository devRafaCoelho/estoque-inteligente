import { randomUUID } from 'node:crypto';
import { ProductCreateRequestSchema } from '@estoque/contracts';
import type {
  AliasRow,
  ProductRow,
} from '../src/modules/catalog/catalog.mapper.js';
import { ProductService } from '../src/modules/catalog/product.service.js';
import type {
  NewProduct,
  ProductChanges,
  ProductFilters,
} from '../src/modules/catalog/product.repository.js';
import {
  householdScope,
  type HouseholdScope,
} from '../src/shared/household-scope/household-scope.js';

export const productInput = (name: string, quantity = 0) =>
  ProductCreateRequestSchema.parse({ name, quantity });

/** Repositórios e colaboradores em memória para um único escopo. */
export function catalogFakes() {
  const scope = householdScope(randomUUID(), null);
  const rows = new Map<string, ProductRow>();
  const deleted = new Set<string>();
  let aliases: AliasRow[] = [];
  const events: object[] = [];
  const cleaned: string[] = [];
  const alerted: string[] = [];
  const failures = { create: '', alerts: false };
  const alive = () => [...rows.values()].filter((r) => !deleted.has(r.id));
  const patch = (id: string, changes: Partial<ProductRow>) => {
    const row = rows.get(id);
    if (!row) throw new Error('missing product');
    const next = { ...row, ...changes };
    rows.set(id, next);
    return next;
  };

  const products = {
    list: async (_s: HouseholdScope, f: ProductFilters = {}) => {
      const sorted = alive().sort((a, b) => a.name.localeCompare(b.name));
      const start = f.after
        ? sorted.findIndex((r) => r.id === f.after?.id) + 1
        : 0;
      return sorted.slice(
        start,
        f.take === undefined ? undefined : start + f.take,
      );
    },
    findById: async (_s: HouseholdScope, id: string) =>
      alive().find((r) => r.id === id) ?? null,
    idsNamed: async (_s: HouseholdScope, name: string) =>
      alive()
        .filter((r) => r.name.toLowerCase() === name.toLowerCase())
        .map((r) => r.id),
    create: async (_s: HouseholdScope, data: NewProduct) => {
      if (data.name === failures.create) throw new Error('internal sql');
      const row: ProductRow = {
        id: randomUUID(),
        quantity: 0,
        avgUnitPrice: null,
        lastPurchasedAt: null,
        lastConsumedAt: null,
        avgWeeklyUsage: null,
        consumptionCycleDays: null,
        repurchaseDays: null,
        notes: null,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      rows.set(row.id, row);
      return row;
    },
    update: async (_s: HouseholdScope, id: string, changes: ProductChanges) =>
      patch(id, changes),
    softDelete: async (_s: HouseholdScope, id: string) => {
      deleted.add(id);
      return true;
    },
    lockNames: async () => {},
  };
  const aliasRepo = {
    list: async (_s: HouseholdScope, productId: string) =>
      aliases.filter((a) => a.productId === productId),
    isTaken: async (_s: HouseholdScope, alias: string) =>
      aliases.some(
        (a) =>
          !deleted.has(a.productId) &&
          a.alias.toLowerCase() === alias.toLowerCase(),
      ),
    create: async (_s: HouseholdScope, productId: string, alias: string) => {
      const row = { id: randomUUID(), productId, alias, createdAt: new Date() };
      aliases.push(row);
      return row;
    },
    releaseFromDeleted: async () => {
      aliases = aliases.filter((a) => !deleted.has(a.productId));
    },
    delete: async (_s: HouseholdScope, productId: string, id: string) => {
      const before = aliases.length;
      aliases = aliases.filter(
        (a) => !(a.id === id && a.productId === productId),
      );
      return aliases.length < before;
    },
  };
  const tx = { run: <T>(work: () => Promise<T>) => work() };
  const logger = {
    info: (fields: object) => void events.push(fields),
    warn: (fields: object) => void events.push(fields),
  };
  const service = new ProductService(
    products,
    {
      recordInitial: async (_s, product, quantity) =>
        void patch(product.id, { quantity }),
      correct: async (_s, id, quantity) => void patch(id, { quantity }),
      recentMovements: async () => [],
    },
    { removeProduct: async (id) => void cleaned.push(id) },
    {
      add: async ({ userId }) => {
        if (failures.alerts) throw new Error('outbox down');
        alerted.push(userId);
        return 'event';
      },
    },
    tx,
    logger,
  );

  return {
    scope,
    products,
    aliasRepo,
    tx,
    service,
    events,
    cleaned,
    alerted,
    failures,
    flush: () => new Promise((resolve) => setImmediate(resolve)),
  };
}
