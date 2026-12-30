import { reportError } from './monitoring';
import { STATUS_PAGE_COPY } from '../ui/StatusPage/statusPageCopy';

export const ERROR_BOUNDARY_COPY = STATUS_PAGE_COPY.error;

export function reportBoundaryError(error: unknown): void {
  reportError(error);
}

export function reloadAfterBoundaryError(): void {
  window.location.reload();
}

export function goHomeAfterBoundaryError(): void {
  window.location.assign('/');
}
