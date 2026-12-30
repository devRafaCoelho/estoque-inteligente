import type { SxProps, Theme } from '@mui/material/styles';

export const chipSx = (color: string) =>
  ({
    bgcolor: `${color}18`,
    color,
    fontWeight: 700,
    borderRadius: 2,
  }) satisfies SxProps<Theme>;
