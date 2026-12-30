export const DESKTOP_SHELL_MIN_WIDTH = 1024;

export type ShellMode = 'touch' | 'desktop';

export interface ShellModeInput {
  width: number;
  pointerCoarse: boolean;
}

/** Pílula no toque e no tablet; sidebar só no desktop com ponteiro fino. */
export function resolveShellMode({
  width,
  pointerCoarse,
}: ShellModeInput): ShellMode {
  if (width < DESKTOP_SHELL_MIN_WIDTH || pointerCoarse) return 'touch';
  return 'desktop';
}

export function prefersReducedMotion(
  media: Pick<MediaQueryList, 'matches'> | null | undefined,
): boolean {
  return Boolean(media?.matches);
}

export function navTransitionMs(reduceMotion: boolean): number {
  return reduceMotion ? 0 : 180;
}
