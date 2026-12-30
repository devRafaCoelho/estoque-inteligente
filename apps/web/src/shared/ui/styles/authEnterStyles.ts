import type { SxProps, Theme } from '@mui/material/styles';

export function authEnterSx(reduceMotion: boolean, delayMs = 0) {
  if (reduceMotion) {
    return {
      opacity: 1,
      transform: 'none',
      animation: 'none',
    } satisfies SxProps<Theme>;
  }

  return {
    '@keyframes authEnter': {
      from: { opacity: 0, transform: 'translateY(14px)' },
      to: { opacity: 1, transform: 'translateY(0)' },
    },
    animation: `authEnter 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms both`,
  } satisfies SxProps<Theme>;
}
