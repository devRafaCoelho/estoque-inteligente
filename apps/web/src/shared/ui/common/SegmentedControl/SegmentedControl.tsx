import { useEffect, useRef, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { SEGMENTED_CONTROL_CONFIG } from './segmentedControlConfig';
import {
  segmentedControlGroupSx,
  segmentedControlScrollSx,
  segmentedControlTrackSx,
  segmentedOptionSx,
} from './SegmentedControl.styled';

export type SegmentedControlValue = string | number;

export interface SegmentedControlOption<
  T extends SegmentedControlValue = string,
> {
  value: T;
  label: ReactNode;
}

export interface SegmentedControlProps<
  T extends SegmentedControlValue = string,
> {
  value: T | null | undefined;
  onChange?: (next: T) => void;
  options?: readonly SegmentedControlOption<T>[];
  ariaLabel?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  scrollable?: boolean;
  wrap?: boolean;
}

function toInternal(value: SegmentedControlValue | null | undefined): string {
  if (value === '' || value == null) {
    return SEGMENTED_CONTROL_CONFIG.emptySentinel;
  }
  return String(value);
}

/** O grupo só emite valores das opções renderizadas. */
function fromInternal<T extends SegmentedControlValue>(
  value: string,
  options: readonly SegmentedControlOption<T>[],
): T | undefined {
  return options.find((option) => toInternal(option.value) === value)?.value;
}

/**
 * Controle segmentado reutilizável (track + opção selecionada em branco).
 * Em modo scrollable, o radius fica no frame externo (viewport), não no conteúdo.
 */
export default function SegmentedControl<
  T extends SegmentedControlValue = string,
>({
  value,
  onChange,
  options = [],
  ariaLabel,
  disabled = false,
  fullWidth = true,
  scrollable = false,
  wrap = false,
}: SegmentedControlProps<T>) {
  const selectedRef = useRef<HTMLButtonElement>(null);
  const stretch = fullWidth && !scrollable && !wrap;

  useEffect(() => {
    if (!scrollable || !selectedRef.current) return;
    selectedRef.current.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [value, scrollable]);

  return (
    <Box sx={scrollable ? segmentedControlScrollSx : undefined}>
      <ToggleButtonGroup
        exclusive
        fullWidth={stretch}
        size="small"
        color="primary"
        value={toInternal(value)}
        disabled={disabled}
        onChange={(_event, next: string | null) => {
          if (next == null) return;
          const selected = fromInternal(String(next), options);
          if (selected === undefined) return;
          onChange?.(selected);
        }}
        aria-label={ariaLabel}
        sx={segmentedControlGroupSx({ stretch, scrollable, wrap })}
      >
        {options.map((option) => {
          const internal = toInternal(option.value);
          const selected = toInternal(value) === internal;
          return (
            <ToggleButton
              key={String(option.value)}
              value={internal}
              ref={selected ? selectedRef : undefined}
              sx={segmentedOptionSx({ stretch, scrollable, wrap })}
            >
              {option.label}
            </ToggleButton>
          );
        })}
      </ToggleButtonGroup>
    </Box>
  );
}

export { segmentedControlTrackSx };
