import type { IntakeMode } from '../../components/IntakeModeTabs/intakeModeTabsConfig';

export const INTAKE_PAGE_CONFIG = {
  defaultValues: { text: '' },
  formMode: 'onTouched' as const,
  draftsStatus: 'draft',
  draftsLimit: 20,
  defaultMode: 'photo' as const,
  modes: {
    text: 'text',
    photo: 'photo',
    manual: 'manual',
  } satisfies Record<IntakeMode, IntakeMode>,
  paths: {
    dashboard: '/dashboard',
    stockOut: '/baixa',
    products: '/produtos',
    preview: (id: string) => `/entrada/${id}/preview`,
  },
};
