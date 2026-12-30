import type { PushMessage, PushResult } from './push-gateway.js';

export interface PushDeviceRepository {
  /** Tokens dos aparelhos da pessoa. */
  list(userId: string): Promise<string[]>;
  count(userId: string): Promise<number>;
  /** O mesmo aparelho passa a pertencer a quem se inscreveu por último. */
  save(userId: string, token: string): Promise<void>;
  remove(userId: string, token: string): Promise<void>;
  deleteAll(userId: string): Promise<void>;
}
export const PUSH_DEVICE_REPOSITORY = Symbol('PUSH_DEVICE_REPOSITORY');

export interface FcmGateway {
  readonly available: boolean;
  send(token: string, message: PushMessage): Promise<PushResult>;
}
export const FCM_GATEWAY = Symbol('FCM_GATEWAY');
