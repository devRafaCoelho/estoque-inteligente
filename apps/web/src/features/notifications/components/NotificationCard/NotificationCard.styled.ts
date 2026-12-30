import type { SxProps, Theme } from '@mui/material/styles';
import type { NotificationTone } from './notificationCardConfig';
import { cardBorderRadius } from '../../../../shared/ui/styles/surfaceStyles';

const TONE_STYLES: Record<string, { unreadBg: string; unreadBorder: string }> =
  {
    error: {
      unreadBg: 'rgba(211, 47, 47, 0.06)',
      unreadBorder: 'error.light',
    },
    warning: {
      unreadBg: 'rgba(237, 108, 2, 0.08)',
      unreadBorder: 'warning.light',
    },
    primary: {
      unreadBg: 'rgba(31, 122, 77, 0.06)',
      unreadBorder: 'primary.light',
    },
    default: {
      unreadBg: 'rgba(31, 122, 77, 0.06)',
      unreadBorder: 'primary.light',
    },
  };

export const notificationCardSx = (
  tone: NotificationTone = 'default',
  unread = false,
) => {
  const palette = TONE_STYLES[tone] || TONE_STYLES.default;
  return {
    px: 1.5,
    pt: 1.5,
    pb: 0.5,
    borderRadius: cardBorderRadius,
    bgcolor: unread ? palette.unreadBg : 'background.paper',
    border: '1px solid',
    borderColor: unread ? palette.unreadBorder : 'divider',
    cursor: 'default',
  };
};

export const notificationCardClickableSx = {
  cursor: 'pointer',
  transition: 'border-color 0.15s ease',
  '&:hover': {
    borderColor: 'primary.main',
  },
};

export const notificationCardTitleSx = (unread: boolean): SxProps<Theme> => ({
  fontWeight: unread ? 800 : 700,
});

export const notificationCardTimestampSx: SxProps<Theme> = {
  mt: 0.75,
  display: 'block',
};

export const notificationCardActionsSx: SxProps<Theme> = {
  mt: 0.25,
  flexWrap: 'wrap',
  '& .MuiButton-root': {
    py: 0.25,
  },
};

export const notificationCardActionsSpacing = 1;
