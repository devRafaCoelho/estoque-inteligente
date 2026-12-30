import SegmentedControl from '../../../../shared/ui/common/SegmentedControl/SegmentedControl';
import {
  INTAKE_MODE_TABS_CONFIG,
  INTAKE_MODE_TABS_COPY,
  type IntakeMode,
} from './intakeModeTabsConfig';

export interface IntakeModeTabsProps {
  value?: IntakeMode;
  onChange?: (mode: IntakeMode) => void;
  disabled?: boolean;
}

/** Escolha Texto | Foto | Manual na entrada. */
export default function IntakeModeTabs({
  value = INTAKE_MODE_TABS_CONFIG.defaultMode,
  onChange,
  disabled = false,
}: IntakeModeTabsProps) {
  return (
    <SegmentedControl<IntakeMode>
      value={value}
      onChange={onChange}
      disabled={disabled}
      ariaLabel={INTAKE_MODE_TABS_COPY.groupAria}
      options={[
        { value: 'text', label: INTAKE_MODE_TABS_COPY.text },
        { value: 'photo', label: INTAKE_MODE_TABS_COPY.photo },
        { value: 'manual', label: INTAKE_MODE_TABS_COPY.manual },
      ]}
    />
  );
}
