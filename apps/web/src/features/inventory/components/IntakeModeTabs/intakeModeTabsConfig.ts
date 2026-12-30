export type IntakeMode = 'text' | 'photo' | 'manual';

export const INTAKE_MODE_TABS_CONFIG: {
  modes: IntakeMode[];
  defaultMode: IntakeMode;
} = {
  modes: ['text', 'photo', 'manual'],
  defaultMode: 'photo',
};

export const INTAKE_MODE_TABS_COPY = {
  groupAria: 'Como registrar a compra',
  text: 'Texto',
  photo: 'Foto',
  manual: 'Manual',
};
