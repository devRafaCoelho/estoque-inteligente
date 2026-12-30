import type { ReferenceOption } from '@estoque/contracts';
import { UNIT_LABELS } from './constants';
import {
  resolveCodeEntityLabel,
  type CodeLabelEntity,
} from './entitySelectOptions';

const UNIT_ENTITIES: ReferenceOption[] = Object.entries(UNIT_LABELS).map(
  ([code, label]) => ({ code, label }),
);

export function unitLabel(
  unit: string | null | undefined,
  units?: readonly CodeLabelEntity[] | null,
): string {
  return resolveCodeEntityLabel(
    unit,
    units?.length ? units : UNIT_ENTITIES,
    unit || 'un',
  );
}

export function formatQuantity(
  quantity: number | string | null | undefined,
  unit: string | null | undefined,
  units?: readonly CodeLabelEntity[] | null,
): string {
  const n = Number(quantity);
  const formatted = Number.isInteger(n)
    ? String(n)
    : n.toFixed(3).replace(/\.?0+$/, '');
  return `${formatted} ${unitLabel(unit, units)}`;
}
