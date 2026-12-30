import { STATUS_PAGE_COPY } from '../../../shared/ui/StatusPage/statusPageCopy';

export function notFoundAction(isAuthenticated: boolean) {
  if (isAuthenticated) {
    return {
      path: '/dashboard',
      label: STATUS_PAGE_COPY.notFound.home,
    };
  }

  return {
    path: '/login',
    label: STATUS_PAGE_COPY.notFound.login,
  };
}
