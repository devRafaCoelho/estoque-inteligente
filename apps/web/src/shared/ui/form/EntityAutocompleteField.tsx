import { useMemo, useState, type ReactNode, type SyntheticEvent } from 'react';
import Autocomplete, {
  createFilterOptions,
  type AutocompleteInputChangeReason,
} from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import type { SelectOption } from '../../lib/entitySelectOptions';
import { FORM_AUTOCOMPLETE_SLOT_PROPS } from './formAutocompleteSlotProps';

export interface EntityAutocompleteOption<
  T extends string = string,
> extends SelectOption {
  value: T;
}

export interface EntityFieldProps<T extends string = string> {
  label?: ReactNode;
  value: T | '' | null | undefined;
  /** Recebe `""` quando a seleção é limpa. */
  onChange: (value: T | '') => void;
  onBlur?: () => void;
  error?: boolean;
  helperText?: ReactNode;
  required?: boolean;
  fullWidth?: boolean;
  disabled?: boolean;
}

export interface EntityAutocompleteFieldProps<
  T extends string = string,
> extends EntityFieldProps<T> {
  loading?: boolean;
  noOptionsText?: ReactNode;
  size?: 'small' | 'medium';
  options?: readonly EntityAutocompleteOption<T>[];
  /** Label de fallback quando `value` ainda não está em `options`. */
  valueLabel?: string | null;
  /** Remonta o campo ao abrir/resetar formulários. */
  fieldKey?: string | number | null;
}

const FILTER_CONFIG = {
  ignoreAccents: true,
  trim: true,
};

function dedupeOptions<T extends string>(
  options: readonly EntityAutocompleteOption<T>[],
): EntityAutocompleteOption<T>[] {
  const seen = new Set<T>();
  return options.filter((option) => {
    if (!option?.value || seen.has(option.value)) return false;
    seen.add(option.value);
    return true;
  });
}

/** Autocomplete controlado (value = code/id string), sem fetch. */
export default function EntityAutocompleteField<T extends string = string>({
  fieldKey,
  ...props
}: EntityAutocompleteFieldProps<T>) {
  return (
    <EntityAutocompleteFieldInner key={fieldKey ?? props.value} {...props} />
  );
}

function EntityAutocompleteFieldInner<T extends string>({
  label,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  required = false,
  fullWidth = true,
  loading = false,
  disabled = false,
  noOptionsText = 'Nenhuma opção encontrada',
  size = 'medium',
  options = [],
  valueLabel,
}: Omit<EntityAutocompleteFieldProps<T>, 'fieldKey'>) {
  const [typedValue, setTypedValue] = useState<string | null>(null);
  const filterOptions = useMemo(
    () => createFilterOptions<EntityAutocompleteOption<T>>(FILTER_CONFIG),
    [],
  );

  const displayOptions = useMemo(() => {
    const deduped = dedupeOptions(options);
    if (
      value &&
      valueLabel &&
      !deduped.some((option) => option.value === value)
    ) {
      return [{ value, label: valueLabel }, ...deduped];
    }
    return deduped;
  }, [options, value, valueLabel]);

  const selectedOption = useMemo(
    () => displayOptions.find((option) => option.value === value) ?? null,
    [displayOptions, value],
  );

  const inputValue =
    typedValue !== null ? typedValue : (selectedOption?.label ?? '');

  const handleInputChange = (
    _event: SyntheticEvent,
    newInputValue: string,
    reason: AutocompleteInputChangeReason,
  ) => {
    if (reason === 'reset') {
      setTypedValue(null);
      return;
    }
    if (reason === 'clear') {
      setTypedValue('');
      return;
    }
    setTypedValue(newInputValue);
    if (reason === 'input' && value) {
      onChange('');
    }
  };

  return (
    <Autocomplete<EntityAutocompleteOption<T>>
      size={size}
      options={displayOptions}
      value={selectedOption}
      inputValue={inputValue}
      disabled={disabled}
      onInputChange={handleInputChange}
      loading={loading}
      onChange={(_event, option) => {
        onChange(option?.value ?? '');
        setTypedValue(null);
      }}
      onBlur={onBlur}
      getOptionLabel={(option) => option.label}
      isOptionEqualToValue={(option, current) => option.value === current.value}
      filterOptions={filterOptions}
      noOptionsText={noOptionsText}
      slotProps={FORM_AUTOCOMPLETE_SLOT_PROPS}
      fullWidth={fullWidth}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          size={size}
          error={error}
          helperText={helperText}
          required={required}
        />
      )}
      renderOption={(props, option) => {
        const { key, ...optionProps } = props;
        return (
          <li key={key ?? `${option.value}-${option.label}`} {...optionProps}>
            {option.label}
          </li>
        );
      }}
    />
  );
}
