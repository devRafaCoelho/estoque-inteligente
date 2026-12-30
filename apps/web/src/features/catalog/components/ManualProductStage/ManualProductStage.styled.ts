import type { SxProps, Theme } from '@mui/material/styles';
import { listItemSurfaceSx } from '../../../../shared/ui/styles/surfaceStyles';

export const addProductButtonSx = {
  width: { xs: '100%', sm: 'auto' },
  flexShrink: 0,
  alignSelf: { sm: 'flex-start' },
} satisfies SxProps<Theme>;

export const stageListSpacing = 1;

export const stageItemSx = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  py: 1.25,
  px: 1.5,
  ...listItemSurfaceSx,
} satisfies SxProps<Theme>;

export const stageItemContentSx = {
  minWidth: 0,
  flex: 1,
} satisfies SxProps<Theme>;

export const stageItemActionsSx = {
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
} satisfies SxProps<Theme>;
