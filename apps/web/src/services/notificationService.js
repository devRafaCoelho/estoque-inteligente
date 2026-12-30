export * from "../shared/api/notifications";
import { onUnreadNotificationsChanged } from "../shared/api/notifications";
export const UNREAD_NOTIFICATIONS_CHANGED_EVENT = "estoque:unread-notifications-changed";
onUnreadNotificationsChanged(() => window.dispatchEvent(new CustomEvent(UNREAD_NOTIFICATIONS_CHANGED_EVENT)));
