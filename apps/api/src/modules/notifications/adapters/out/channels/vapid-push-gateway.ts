import { isPublicPushEndpoint } from '@estoque/contracts';
import webpush from 'web-push';
import type { EventLogger } from '../../../../../shared/logging/logger.js';
import type {
  PushGateway,
  PushMessage,
  PushResult,
} from '../../../application/ports/push-gateway.js';
import type { PushSubscription } from '../../../domain/notification.js';

const TIMEOUT_MS = 5000;

export interface VapidKeys {
  subject: string;
  publicKey: string;
  privateKey: string;
}

type Send = typeof webpush.sendNotification;

const statusOf = (error: unknown): number | null => {
  const code: unknown =
    typeof error === 'object' && error !== null
      ? Reflect.get(error, 'statusCode')
      : null;
  return typeof code === 'number' ? code : null;
};

export class VapidPushGateway implements PushGateway {
  private readonly keys: VapidKeys | null;

  constructor(
    keys: VapidKeys,
    logger: EventLogger,
    private readonly deliver: Send = (...args) =>
      webpush.sendNotification(...args),
  ) {
    this.keys = VapidPushGateway.validate(keys, logger);
  }

  get publicKey(): string | null {
    return this.keys?.publicKey ?? null;
  }

  async send(
    { endpoint, p256dh, auth }: PushSubscription,
    message: PushMessage,
  ): Promise<PushResult> {
    if (!this.keys) return { status: 'failed', code: null };
    // Inscrições gravadas pelo legado não passaram por esta checagem.
    if (!isPublicPushEndpoint(endpoint)) return { status: 'expired' };
    try {
      await this.deliver(
        { endpoint, keys: { p256dh, auth } },
        JSON.stringify(message),
        { vapidDetails: this.keys, timeout: TIMEOUT_MS },
      );
      return { status: 'delivered' };
    } catch (error) {
      const code = statusOf(error);
      return code === 404 || code === 410
        ? { status: 'expired' }
        : { status: 'failed', code };
    }
  }

  /** Chaves inválidas desligam o push sem impedir a subida. */
  private static validate(keys: VapidKeys, logger: EventLogger) {
    if (!keys.publicKey || !keys.privateKey) return null;
    try {
      webpush.getVapidHeaders(
        'https://fcm.googleapis.com',
        keys.subject,
        keys.publicKey,
        keys.privateKey,
        'aes128gcm',
      );
      return keys;
    } catch {
      logger.warn(
        { event: 'notifications.push_disabled' },
        'notifications.push_disabled',
      );
      return null;
    }
  }
}
