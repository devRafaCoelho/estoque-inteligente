import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppSnackbar } from '../../../shared/lib/useAppSnackbar';
import { errorMessage } from '../../../shared/api-client';
import { markNotificationRead } from '../../../shared/api/notifications';
import {
  resolveSuggestedUnit,
  type NotificationItem,
} from '../lib/notificationPayload';
import {
  resolveNotificationDestination,
  resolveSuggestedQuantity,
  isUsualConsumeNotification,
  type NotificationDestinationState,
} from '../lib/resolveNotificationDestination';

export interface NotificationActionsOptions {
  onAfterMarkRead?: () => void | Promise<void>;
  markReadSuccessMessage?: string;
  markReadErrorMessage?: string;
}

/**
 * Ações reutilizáveis de notificação (dashboard + página de alertas).
 * Deep link: produto, /baixa ou diálogo rápido com quantidade usual (F3-1.3).
 */
export function useNotificationActions({
  onAfterMarkRead,
  markReadSuccessMessage = 'Alerta marcado como lido',
  markReadErrorMessage = 'Não foi possível marcar o alerta',
}: NotificationActionsOptions = {}) {
  const navigate = useNavigate();
  const { success, error } = useAppSnackbar();

  const markRead = useCallback(
    async (
      notification: NotificationItem,
      { silent = false }: { silent?: boolean } = {},
    ) => {
      if (!notification.unread) return false;
      try {
        await markNotificationRead(notification.id);
        if (!silent && markReadSuccessMessage) {
          success(markReadSuccessMessage);
        }
        if (onAfterMarkRead) await onAfterMarkRead();
        return true;
      } catch (err) {
        if (!silent) {
          error(errorMessage(err, markReadErrorMessage));
        }
        return false;
      }
    },
    [
      error,
      markReadErrorMessage,
      markReadSuccessMessage,
      onAfterMarkRead,
      success,
    ],
  );

  const openNotification = useCallback(
    async (notification: NotificationItem) => {
      const destination = resolveNotificationDestination(notification);
      if (!destination) return false;

      if (notification.unread) {
        await markRead(notification, { silent: true });
      }

      const suggestedQuantity = resolveSuggestedQuantity(notification);
      const usual = isUsualConsumeNotification(notification);
      const state: NotificationDestinationState = {
        ...(destination.state || {}),
        ...(suggestedQuantity != null
          ? {
              suggestedQuantity,
              unit:
                destination.state?.unit || resolveSuggestedUnit(notification),
            }
          : {}),
        ...(usual ? { usualConsume: true } : {}),
      };
      const hasState = Object.keys(state).length > 0;

      navigate(destination.path, hasState ? { state } : undefined);
      return true;
    },
    [markRead, navigate],
  );

  return { markRead, openNotification };
}
