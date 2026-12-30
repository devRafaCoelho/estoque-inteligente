import type { FinanceTip, StockStatus } from '@estoque/contracts';
import type { MonthTrend } from './finance-period.js';

export interface CategoryTotal {
  category: string;
  total: number;
  label?: string | null;
}

/** Produto ativo com preço e consumo conhecidos. */
export interface ConsumptionCost {
  id: string;
  name: string;
  unit: string;
  status: StockStatus;
  weeklyUsage: number;
  unitPrice: number;
  weeklyCost: number;
}

export interface TipsInput {
  /** Do maior para o menor total. */
  byCategory: readonly CategoryTotal[];
  /** Só no mês corrente. */
  trend: MonthTrend | null;
  products: readonly ConsumptionCost[];
}

const brl = (value: number) => value.toFixed(2).replace('.', ',');
const usage = (p: ConsumptionCost) =>
  `${Math.round(p.weeklyUsage * 10) / 10} ${p.unit || 'un'}/sem.`;

function spendTips(
  byCategory: readonly CategoryTotal[],
  trend: MonthTrend | null,
): FinanceTip[] {
  const tips: FinanceTip[] = [];
  const total = byCategory.reduce((sum, row) => sum + row.total, 0);
  const [top] = byCategory;
  if (total <= 0 || !top) {
    return [
      {
        id: 'no_purchases',
        severity: 'info',
        source: 'spend',
        message:
          'Ainda não há compras com preço neste mês. Informe o preço unitário no preview da entrada para alimentar o financeiro.',
      },
    ];
  }
  const share = Math.round((top.total / total) * 100);
  if (share >= 30) {
    tips.push({
      id: 'category_share',
      severity: 'info',
      source: 'spend',
      message: `A categoria "${top.label || top.category}" representa ${share}% dos gastos do mês.`,
      category: top.category,
    });
  }
  if (!trend || trend.previousTotal <= 0) return tips;
  if (trend.deltaPercent >= 20) {
    const extra = Math.max(0, trend.total - trend.previousTotal);
    tips.push({
      id: 'month_up',
      severity: 'warning',
      source: 'spend',
      message: `Você gastou R$ ${brl(extra)} a mais neste mês do que no anterior.`,
    });
  } else if (trend.projectedTotal > trend.previousTotal * 1.15) {
    tips.push({
      id: 'month_projection',
      severity: 'warning',
      source: 'spend',
      message: `No ritmo atual, o mês pode fechar em torno de R$ ${brl(trend.projectedTotal)} (acima do mês passado).`,
    });
  }
  return tips;
}

function consumptionTips(products: readonly ConsumptionCost[]): FinanceTip[] {
  const sorted = [...products].sort((a, b) => b.weeklyCost - a.weeklyCost);
  const scarce = sorted.filter((p) => p.status !== 'ok');
  const [top] = scarce;
  if (!top) {
    const [heavy] = sorted;
    if (!heavy || heavy.weeklyCost < 15) return [];
    return [
      {
        id: 'consumption_heavy_usage',
        severity: 'info',
        source: 'consumption',
        productId: heavy.id,
        message: `"${heavy.name}" é um dos itens de maior consumo estimado (~${usage(heavy)}), cerca de R$ ${brl(heavy.weeklyCost)} por semana pelo preço médio registrado.`,
      },
    ];
  }
  const state = top.status === 'out' ? 'zerado' : 'acabando';
  const tips: FinanceTip[] = [
    {
      id: 'consumption_low_out_cost',
      severity: 'warning',
      source: 'consumption',
      productId: top.id,
      message: `"${top.name}" está ${state} e, pelo seu uso (~${usage(top)} a R$ ${brl(top.unitPrice)}), isso pesa cerca de R$ ${brl(top.weeklyCost)} por semana se você repor no ritmo usual.`,
    },
  ];
  if (scarce.length >= 2) {
    const bundle = scarce.slice(0, 5);
    const sum =
      Math.round(bundle.reduce((s, p) => s + p.weeklyCost, 0) * 100) / 100;
    tips.push({
      id: 'consumption_low_out_bundle',
      severity: 'info',
      source: 'consumption',
      message: `${bundle.length} itens baixos/zerados com preço e consumo conhecidos somam cerca de R$ ${brl(sum)}/semana no ritmo usual.`,
    });
  }
  return tips;
}

export function buildFinanceTips({
  byCategory,
  trend,
  products,
}: TipsInput): FinanceTip[] {
  const tips = [...spendTips(byCategory, trend), ...consumptionTips(products)];
  if (tips.length) return tips;
  return [
    {
      id: 'generic_safe',
      severity: 'info',
      source: 'generic',
      message:
        'Ainda há poucos dados de gasto e consumo. Registre preços nas entradas e baixas para dicas mais precisas.',
    },
  ];
}
