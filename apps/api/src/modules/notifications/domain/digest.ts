import type { Notification, NotificationPreferences } from './notification.js';

export const DIGEST_LIMIT = 20;

export type DigestBlock = 'disabled' | 'quiet_hours';

export function digestBlock(
  prefs: NotificationPreferences,
  now: Date,
): DigestBlock | null {
  if (!prefs.emailDigest) return 'disabled';
  return prefs.quietHours.covers(now) ? 'quiet_hours' : null;
}

/** Alertas não lidos posteriores ao último digest, os mais recentes primeiro. */
export function selectDigest(
  notifications: readonly Notification[],
  lastDigestAt: Date | null,
): Notification[] {
  const baseline = lastDigestAt?.getTime() ?? 0;
  return notifications
    .filter((n) => n.readAt === null && n.createdAt.getTime() > baseline)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, DIGEST_LIMIT);
}
