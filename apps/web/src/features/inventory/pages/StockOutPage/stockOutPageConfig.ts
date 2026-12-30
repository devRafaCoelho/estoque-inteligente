export const STOCK_OUT_PAGE_CONFIG = {
  defaultValues: { text: '' },
  formMode: 'onTouched' as const,
  draftsStatus: 'draft',
  draftsLimit: 20,
  paths: {
    dashboard: '/dashboard',
    intake: '/entrada',
    preview: (id: string) => `/baixa/${id}/preview`,
  },
};
