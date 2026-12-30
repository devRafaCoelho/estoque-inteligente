import type { Recipient } from '../../domain/notification.js';

/** Contas ativas e suas preferências. */
export interface Recipients {
  find(userId: string): Promise<Recipient | null>;
  activeIds(): Promise<string[]>;
  digestIds(): Promise<string[]>;
  setPushEnabled(userId: string, enabled: boolean): Promise<void>;
  /** Só reserva se a data do último digest ainda for `previous`. */
  claimDigest(
    userId: string,
    previous: Date | null,
    at: Date,
  ): Promise<boolean>;
  releaseDigest(
    userId: string,
    claimed: Date,
    previous: Date | null,
  ): Promise<void>;
}
export const RECIPIENTS = Symbol('RECIPIENTS');
