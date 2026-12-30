import type { DomainErrorRegistry } from '../../../../../shared/errors/domain-error.registry.js';
import {
  InvalidNotificationCursorError,
  NotificationsError,
} from '../../../domain/errors.js';

export function registerNotificationsErrors(
  registry: DomainErrorRegistry,
): void {
  registry.register(NotificationsError, (error) => {
    const detail = error.message;
    return error instanceof InvalidNotificationCursorError
      ? { status: 422, detail, errors: [{ field: 'cursor', message: detail }] }
      : { status: 404, detail };
  });
}
