import type { HomeData, Period } from '../../application/ports/home-data.js';
import type { ChatScope } from '../../domain/chat.js';
import type {
  HomeProduct,
  ListItem,
  Spending,
  Tip,
} from '../../domain/context.js';
import type { ListPreview } from '../../domain/proposals.js';
import type { CatalogDirectoryService } from '../../../catalog/catalog-directory.service.js';
import type { FinanceReader } from '../../../finance/finance-reader.js';
import type { ShoppingListService } from '../../../shopping/shopping-list.service.js';

const toListItem = (i: {
  name: string;
  suggestedQty: number | null;
  unit: string;
}): ListItem => ({
  name: i.name,
  quantity: i.suggestedQty,
  unit: i.unit || 'un',
});

export class ModulesHomeData implements HomeData {
  constructor(
    private readonly catalog: Pick<CatalogDirectoryService, 'listActive'>,
    private readonly shopping: Pick<
      ShoppingListService,
      'pendingItems' | 'preview'
    >,
    private readonly finance: Pick<FinanceReader, 'summary' | 'tips'>,
  ) {}

  async products(scope: ChatScope): Promise<HomeProduct[]> {
    return (await this.catalog.listActive(scope)).map((p) => ({
      id: p.id,
      name: p.name,
      quantity: p.quantity,
      unit: p.unit || 'un',
      minQuantity: p.minQuantity,
      status: p.stockStatus,
    }));
  }

  async pendingItems(scope: ChatScope): Promise<ListItem[]> {
    return (await this.shopping.pendingItems(scope)).map(toListItem);
  }

  async listPreview(scope: ChatScope): Promise<ListPreview> {
    const preview = await this.shopping.preview(scope);
    return {
      suggestions: preview.newSuggestions.map(toListItem),
      pendingCount: preview.pendingCount,
      pendingNames: preview.pendingNames,
    };
  }

  async spending(scope: ChatScope): Promise<Spending> {
    const { month: m, byCategory } = await this.finance.summary(scope);
    return {
      month: {
        total: m.total,
        count: m.count,
        previousTotal: m.previousTotal,
        deltaPercent: m.deltaPercent,
        projectedTotal: m.projectedTotal,
      },
      byCategory: byCategory.map(({ category, total }) => ({
        category,
        total,
      })),
    };
  }

  async tips(scope: ChatScope, period: Period = {}): Promise<Tip[]> {
    const { tips } = await this.finance.tips(scope, period);
    return tips.map((t) => ({
      id: t.id,
      severity: t.severity,
      message: t.message,
      source: t.source || null,
      category: t.category || null,
    }));
  }
}
