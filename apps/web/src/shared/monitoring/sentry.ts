import { captureException, init } from '@sentry/react';
import { scrubBreadcrumb, scrubEvent, type ErrorReporter } from './scrub';

export function startSentry(dsn: string): ErrorReporter {
  init({
    dsn,
    environment: import.meta.env.MODE,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (crumb) => scrubBreadcrumb(crumb),
  });
  return {
    capture: (error, tags) => {
      captureException(error, { tags });
    },
  };
}
