import type { SxProps, Theme } from '@mui/material/styles';

export const actionAreaSx = {
  minHeight: 96,
} satisfies SxProps<Theme>;

export const cardContentSx = {
  py: 1.75,
  '&:last-child': { pb: 1.75 },
} satisfies SxProps<Theme>;

export const infoBoxSx = {
  minWidth: 0,
  flex: 1,
} satisfies SxProps<Theme>;

export const quantitySx = {
  mt: 1.25,
} satisfies SxProps<Theme>;
