/** Leitura de outro contexto, implementada fora do módulo (ADR-0022). */
export interface PushSubscriptionsReader {
  hasAny(userId: string): Promise<boolean>;
}

export const PUSH_SUBSCRIPTIONS_READER = Symbol('PUSH_SUBSCRIPTIONS_READER');
