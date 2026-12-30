import {
  HouseholdResponseSchema,
  IntakeConfirmResponseSchema,
  IntakeResponseSchema,
  ProductResponseSchema,
  StockOutConfirmResponseSchema,
  StockOutResponseSchema,
} from '@estoque/contracts';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import type { ContractApp } from './contract-client.js';

export interface FlowItem {
  name: string;
  quantity: number;
  unit?: string;
  unitPrice?: number;
  category?: string;
  productId?: string;
}

/** Pessoa autenticada com atalhos para os fluxos de estoque. */
export async function stockUser(app: ContractApp) {
  const { token, user } = await app.signUp();
  const prisma = app.get(PrismaService);
  const call = (
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ) => app.call(method, path, { token, body, headers });

  const intakeDraft = async (items: FlowItem[]) =>
    (
      await app.ok(
        call('POST', '/api/intakes', {
          storeName: 'Mercado',
          items: items.map((i) => ({ unit: 'un', ...i })),
        }),
        IntakeResponseSchema,
        201,
      )
    ).intake.id;
  const confirmIntake = (
    id: string,
    items: FlowItem[],
    extra: object = {},
    key?: string,
  ) =>
    call(
      'POST',
      `/api/intakes/${id}/confirm`,
      { items: items.map((i) => ({ unit: 'un', ...i })), ...extra },
      key ? { 'Idempotency-Key': key } : {},
    );

  return {
    token,
    userId: user.id,
    call,
    intakeDraft,
    confirmIntake,
    async intake(items: FlowItem[], extra: object = {}) {
      return app.ok(
        confirmIntake(await intakeDraft(items), items, extra),
        IntakeConfirmResponseSchema,
      );
    },
    async stockOut(productId: string, quantity: number) {
      const { stockOut } = await app.ok(
        call('POST', '/api/stock-outs', { items: [{ productId }] }),
        StockOutResponseSchema,
        201,
      );
      return app.ok(
        call('POST', `/api/stock-outs/${stockOut.id}/confirm`, {
          items: [{ productId, name: 'Item', quantity, unit: 'un' }],
        }),
        StockOutConfirmResponseSchema,
      );
    },
    async consume(productId: string, quantity: number) {
      return app.ok(
        call('POST', `/api/products/${productId}/consume`, { quantity }),
        ProductResponseSchema,
      );
    },
    async markOut(productId: string) {
      return app.ok(
        call('POST', `/api/products/${productId}/mark-out`, {}),
        ProductResponseSchema,
      );
    },
    async product(
      name: string,
      quantity: number,
      extra: {
        minQuantity?: number;
        avgUnitPrice?: number;
        householdId?: string;
        active?: boolean;
      } = {},
    ) {
      const row = await prisma.product.create({
        data: { userId: user.id, name, quantity, ...extra },
      });
      return row.id;
    },
    async household(...members: { userId: string }[]) {
      const { household } = await app.ok(
        call('POST', '/api/households', { name: 'Casa' }),
        HouseholdResponseSchema,
        201,
      );
      for (const { userId } of members) {
        await prisma.householdMember.create({
          data: { householdId: household.id, userId, role: 'member' },
        });
      }
      return household.id;
    },
  };
}

export type StockUser = Awaited<ReturnType<typeof stockUser>>;
