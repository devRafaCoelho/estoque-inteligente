import { describe, expect, it } from 'vitest';
import {
  navTransitionMs,
  prefersReducedMotion,
  resolveShellMode,
} from './shellMode';

describe('resolveShellMode', () => {
  it('uses the touch shell on a phone [CA-01]', () => {
    expect(resolveShellMode({ width: 390, pointerCoarse: true })).toBe('touch');
  });

  it('uses the touch shell on a tablet [CA-02]', () => {
    expect(resolveShellMode({ width: 768, pointerCoarse: true })).toBe('touch');
  });

  it('uses the desktop shell with a fine pointer [CA-03]', () => {
    expect(resolveShellMode({ width: 1280, pointerCoarse: false })).toBe(
      'desktop',
    );
  });

  it('keeps the touch shell on a wide coarse pointer', () => {
    expect(resolveShellMode({ width: 1280, pointerCoarse: true })).toBe(
      'touch',
    );
  });
});

describe('navTransitionMs', () => {
  it('disables the pill motion when reduced motion is requested [CA-09]', () => {
    expect(prefersReducedMotion({ matches: true })).toBe(true);
    expect(navTransitionMs(true)).toBe(0);
    expect(navTransitionMs(false)).toBeGreaterThan(0);
  });
});
