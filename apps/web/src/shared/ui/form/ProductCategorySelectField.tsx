import type { ReferenceOption } from '@estoque/contracts';
import { listProductCategories } from '../../api/catalog';
import EntityAutocompleteField, {
  type EntityFieldProps,
} from './EntityAutocompleteField';
import { useEntitySelectOptions } from './useEntitySelectOptions';

export interface ProductCategorySelectFieldProps extends EntityFieldProps {
  size?: 'small' | 'medium';
  productCategories?: readonly ReferenceOption[] | null;
}

export default function ProductCategorySelectField({
  label = 'Categoria',
  value,
  onChange,
  onBlur,
  error,
  helperText,
  required = false,
  fullWidth = true,
  disabled = false,
  size = 'medium',
  productCategories,
}: ProductCategorySelectFieldProps) {
  const { options, loading } = useEntitySelectOptions({
    items: productCategories,
    loadItems: listProductCategories,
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
      noOptionsText="Nenhuma categoria encontrada"
    />
  );
}
