import type { SxProps, Theme } from '@mui/material/styles';
import { SOCIAL_AUTH_ICON_SIZE_PX } from '../../../../shared/lib/socialAuthPresentation';

/** Visual alinhado ao botão Google / Toolpad Sign-in. */
export const appleSignInButtonSx = {
  color: 'text.primary',
  borderColor: 'divider',
  bgcolor: 'background.paper',
  fontWeight: 700,
  '&:hover': {
    borderColor: 'text.primary',
    bgcolor: 'action.hover',
  },
} satisfies SxProps<Theme>;

export const appleSignInIconOnlySx = {
  width: SOCIAL_AUTH_ICON_SIZE_PX,
  minWidth: SOCIAL_AUTH_ICON_SIZE_PX,
  height: SOCIAL_AUTH_ICON_SIZE_PX,
  minHeight: SOCIAL_AUTH_ICON_SIZE_PX,
  p: 0,
  borderRadius: '50%',
} satisfies SxProps<Theme>;
