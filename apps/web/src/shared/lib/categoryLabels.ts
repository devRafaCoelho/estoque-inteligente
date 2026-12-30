import type { ReferenceOption } from '@estoque/contracts';
import { CATEGORY_LABELS } from './constants';
import {
  resolveCodeEntityLabel,
  type CodeLabelEntity,
} from './entitySelectOptions';

const CATEGORY_ENTITIES: ReferenceOption[] = Object.entries(
  CATEGORY_LABELS,
).map(([code, label]) => ({ code, label }));

export function categoryLabel(
  category: string | null | undefined,
  categories?: readonly CodeLabelEntity[] | null,
): string {
  return resolveCodeEntityLabel(
    category,
    categories?.length ? categories : CATEGORY_ENTITIES,
    category || 'Outros',
  );
}
