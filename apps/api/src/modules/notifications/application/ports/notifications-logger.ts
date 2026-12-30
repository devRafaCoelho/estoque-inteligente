/** Só ids, códigos e contagens: nunca conteúdo de alerta ou endereço. */
export interface NotificationsLogger {
  created(event: { userId: string; count: number }): void;
  evaluationFailed(event: { userId: string; reason: string }): void;
  pushFailed(event: { userId: string; code: number | null }): void;
  deliveryFailed(event: { userId: string; reason: string }): void;
  jobFinished(event: { job: string } & Record<string, number | string>): void;
}
export const NOTIFICATIONS_LOGGER = Symbol('NOTIFICATIONS_LOGGER');

export const reasonOf = (error: unknown) =>
  error instanceof Error ? error.name : 'unknown';
