import { useEffect, useState } from 'react';
import { resolveShellMode, type ShellMode } from './shellMode';

function readShellMode(): ShellMode {
  if (typeof window === 'undefined') return 'touch';
  return resolveShellMode({
    width: window.innerWidth,
    pointerCoarse: window.matchMedia('(pointer: coarse)').matches,
  });
}

export function useShellMode(): ShellMode {
  const [mode, setMode] = useState<ShellMode>(readShellMode);

  useEffect(() => {
    const update = () => setMode(readShellMode());
    const coarse = window.matchMedia('(pointer: coarse)');
    window.addEventListener('resize', update);
    coarse.addEventListener('change', update);
    update();
    return () => {
      window.removeEventListener('resize', update);
      coarse.removeEventListener('change', update);
    };
  }, []);

  return mode;
}

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;

    const update = () => {
      const keyboardOpen = window.innerHeight - viewport.height > 120;
      setOpen(keyboardOpen);
      document.documentElement.toggleAttribute(
        'data-keyboard-open',
        keyboardOpen,
      );
    };

    viewport.addEventListener('resize', update);
    update();
    return () => {
      viewport.removeEventListener('resize', update);
      document.documentElement.removeAttribute('data-keyboard-open');
    };
  }, []);

  return open;
}

export function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduce(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);

  return reduce;
}
