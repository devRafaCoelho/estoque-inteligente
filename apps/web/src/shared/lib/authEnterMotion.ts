export const AUTH_ENTER_DURATION_MS = 600;
export const AUTH_ENTER_FORM_DELAY_MS = 280;

export function authEnterTotalMs(reduceMotion: boolean): number {
  if (reduceMotion) return 0;
  return AUTH_ENTER_DURATION_MS + AUTH_ENTER_FORM_DELAY_MS;
}

export function authEnterEnabled(reduceMotion: boolean): boolean {
  return !reduceMotion;
}
