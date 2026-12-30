import type { BrazilianState } from '@estoque/contracts';
import { listBrazilianStates } from '../../api/catalog';
import { buildBrazilianStateOptions } from '../../lib/entitySelectOptions';
import EntityAutocompleteField, {
  type EntityFieldProps,
} from './EntityAutocompleteField';
import { useEntitySelectOptions } from './useEntitySelectOptions';

export interface BrazilianStateSelectFieldProps extends EntityFieldProps {
  brazilianStates?: readonly BrazilianState[] | null;
}

export default function BrazilianStateSelectField({
  label = 'UF',
  value,
  onChange,
  onBlur,
  error,
  helperText,
  required = false,
  fullWidth = true,
  disabled = false,
  brazilianStates,
}: BrazilianStateSelectFieldProps) {
  const { options, loading } = useEntitySelectOptions({
    items: brazilianStates,
    loadItems: listBrazilianStates,
    mapOptions: buildBrazilianStateOptions,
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
      options={options}
      loading={loading}
      noOptionsText="Nenhuma UF encontrada"
    />
  );
}
