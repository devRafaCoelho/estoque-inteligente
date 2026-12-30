export const LOGIN_PAGE_CONFIG = {
  dashboardPath: '/dashboard',
  registerPath: '/cadastro',
  forgotPasswordPath: '/esqueci-senha',
  defaultValues: {
    email: '',
    password: '',
  },
  formMode: 'onTouched' as const,
  stackSpacing: 2.5,
};
