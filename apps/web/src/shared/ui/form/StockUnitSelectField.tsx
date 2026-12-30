import type { ReferenceOption } from '@estoque/contracts';
import { listStockUnits } from '../../api/catalog';
import EntityAutocompleteField, {
  type EntityFieldProps,
} from './EntityAutocompleteField';
import { useEntitySelectOptions } from './useEntitySelectOptions';

export interface StockUnitSelectFieldProps extends EntityFieldProps {
  size?: 'small' | 'medium';
  stockUnits?: readonly ReferenceOption[] | null;
}

export default function StockUnitSelectField({
  label = 'Unidade',
  value,
  onChange,
  onBlur,
  error,
  helperText,
  required = false,
  fullWidth = true,
  disabled = false,
  size = 'medium',
  stockUnits,
}: StockUnitSelectFieldProps) {
  const { options, loading } = useEntitySelectOptions({
    items: stockUnits,
    loadItems: listStockUnits,
  });

  return (
    <EntityAutocompleteField
      label={label}
      value={value ?? ''}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
      helperText={helperText}
      required={required}
      fullWidth={fullWidth}
      disabled={disabled}
      size={size}
      options={options}
      loading={loading}
      noOptionsText="Nenhuma unidade encontrada"
    />
  );
}
