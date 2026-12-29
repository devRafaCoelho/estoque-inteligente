import { z } from 'zod';
import type { ParsedItem } from '../../../application/ports/text-parser.js';
import { PRODUCT_CATEGORIES, STOCK_UNITS } from '../../../domain/quantity.js';
import { AiError } from './ai-client.js';
import { guessCategory, normalizeUnit } from './text-heuristics.js';

export type AiJson = Record<string, unknown>;

const isObject = (value: unknown): value is AiJson =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function extractJson(text: string): AiJson {
  const raw = text.trim();
  const candidate = (
    /```(?:json)?\s*([\s\S]*?)```/i.exec(raw)?.[1] ?? raw
  ).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) throw new AiError('invalid_response');
  try {
    const json: unknown = JSON.parse(candidate.slice(start, end + 1));
    if (isObject(json)) return json;
  } catch {
    // Tratado abaixo, sem expor o trecho inválido.
  }
  throw new AiError('invalid_response');
}

const ItemSchema = z.object({
  name: z.string().min(1).max(200),
  quantity: z.number().min(0.001).max(999_999_999),
  unit: z.enum(STOCK_UNITS),
  category: z.enum(PRODUCT_CATEGORIES),
  unitPrice: z.number().min(0).max(9_999_999_999).nullable(),
  confidence: z.number().min(0).max(1),
});
const ItemsSchema = z.array(ItemSchema).min(1);

const text = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value).trim()
    : '';
const present = (value: unknown) => value !== null && value !== undefined;

export function readItems(json: AiJson): {
  storeName: string | null;
  items: ParsedItem[];
} {
  const raw: unknown[] = Array.isArray(json.items) ? json.items : [];
  if (!raw.length) throw new AiError('empty');
  const result = ItemsSchema.safeParse(
    raw.map((entry) => {
      const item = isObject(entry) ? entry : {};
      const name = text(item.name);
      return {
        name,
        quantity: Number(item.quantity),
        unit: normalizeUnit(text(item.unit)),
        category:
          PRODUCT_CATEGORIES.find((c) => c === item.category) ??
          guessCategory(name),
        unitPrice: present(item.unitPrice) ? Number(item.unitPrice) : null,
        confidence: present(item.confidence) ? Number(item.confidence) : 0.75,
      };
    }),
  );
  if (!result.success) throw new AiError('invalid_response');
  return {
    storeName: text(json.storeName).slice(0, 200) || null,
    items: result.data,
  };
}
