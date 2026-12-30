import type { PushSubscription } from '../../domain/notification.js';

export interface PushMessage {
  title: string;
  body: string;
  tag: string;
  data: Record<string, unknown>;
}

export type PushResult =
  | { status: 'delivered' | 'expired' }
  | { status: 'failed'; code: number | null };

export interface PushGateway {
  /** Chave pública VAPID, ou `null` quando o push está indisponível. */
  readonly publicKey: string | null;
  send(
    subscription: PushSubscription,
    message: PushMessage,
  ): Promise<PushResult>;
}
export const PUSH_GATEWAY = Symbol('PUSH_GATEWAY');
