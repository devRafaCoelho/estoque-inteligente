import type { ShellMode } from './shellMode';

export const SOCIAL_AUTH_ICON_SIZE_PX = 56;

/** No toque o botão social mostra só o ícone; no desktop fino o rótulo permanece. */
export function socialAuthIconOnly(mode: ShellMode): boolean {
  return mode === 'touch';
}
