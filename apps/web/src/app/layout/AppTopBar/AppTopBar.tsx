import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import Avatar from '@mui/material/Avatar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import brandLogo from '../../../shared/assets/brand-logo.png';
import { useAuth } from '../../../shared/session/AuthContext';
import {
  getUnreadNotificationsCount,
  onUnreadNotificationsChanged,
} from '../../../shared/api/notifications';
import HeaderLogoutDialog from '../../../shared/ui/common/HeaderLogoutDialog';
import { APP_HEADER_SURFACE } from '../../../shared/ui/theme';
import HeaderProfileMenu from '../Header/components/HeaderProfileMenu';
import { HEADER_COPY } from '../Header/headerCopy';
import { HEADER_PATHS } from '../Header/headerConfig';
import { getInitials } from '../Header/headerUtils';
import { APP_PATHS } from '../../navigation';
import { APP_TOP_BAR_COPY } from './appTopBarCopy';

export default function AppTopBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [profileAnchorEl, setProfileAnchorEl] = useState<HTMLElement | null>(
    null,
  );
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const previousPathRef = useRef<string | undefined>(undefined);

  const userDisplayName = user?.name || '';
  const userInitials =
    getInitials(userDisplayName) || HEADER_COPY.avatarFallback;

  const refreshUnreadCount = useCallback(async (force = false) => {
    try {
      const data = await getUnreadNotificationsCount(force);
      setUnreadCount(data.unreadCount);
    } catch {
      // Mantém o último valor conhecido.
    }
  }, []);

  useEffect(() => {
    let active = true;
    const previousPath = previousPathRef.current;
    const force =
      previousPath !== undefined && previousPath !== location.pathname;
    previousPathRef.current = location.pathname;

    (async () => {
      try {
        const data = await getUnreadNotificationsCount(force);
        if (active) setUnreadCount(data.unreadCount);
      } catch {
        // Mantém o último valor conhecido.
      }
    })();

    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(
    () =>
      onUnreadNotificationsChanged(() => {
        void refreshUnreadCount(true);
      }),
    [refreshUnreadCount],
  );

  return (
    <>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 35,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 2,
          pt: 'calc(0.75rem + var(--safe-top))',
          pb: 1,
          bgcolor: APP_HEADER_SURFACE,
        }}
      >
        <Box
          component="button"
          type="button"
          aria-label={APP_TOP_BAR_COPY.brandHomeAria}
          onClick={() => navigate(APP_PATHS.home)}
          sx={{
            flex: 1,
            minWidth: 0,
            minHeight: 44,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            p: 0,
            border: 0,
            bgcolor: 'transparent',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <Box
            component="img"
            src={brandLogo}
            alt={APP_TOP_BAR_COPY.brandName}
            sx={{
              height: 44,
              width: 'auto',
              maxWidth: 'min(220px, 58vw)',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </Box>
        <Tooltip title={HEADER_COPY.notificationsTooltip}>
          <IconButton
            aria-label={HEADER_COPY.notificationsAria}
            onClick={() => navigate(HEADER_PATHS.notifications)}
          >
            <Badge badgeContent={unreadCount} color="error" max={99}>
              <NotificationsOutlinedIcon />
            </Badge>
          </IconButton>
        </Tooltip>
        <Tooltip title={HEADER_COPY.avatarTooltip}>
          <IconButton
            aria-label={HEADER_COPY.avatarTooltip}
            onClick={(event) => setProfileAnchorEl(event.currentTarget)}
            sx={{ p: 0.5 }}
          >
            <Avatar
              sx={{
                bgcolor: 'primary.main',
                width: 36,
                height: 36,
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              {userInitials}
            </Avatar>
          </IconButton>
        </Tooltip>
      </Box>

      <HeaderProfileMenu
        anchorEl={profileAnchorEl}
        onClose={() => setProfileAnchorEl(null)}
        userDisplayName={userDisplayName}
        userEmail={user?.email}
        onMinhaConta={() => {
          setProfileAnchorEl(null);
          navigate(HEADER_PATHS.minhaConta);
        }}
        onLogout={() => {
          setProfileAnchorEl(null);
          setLogoutDialogOpen(true);
        }}
      />
      <HeaderLogoutDialog
        open={logoutDialogOpen}
        onCancel={() => setLogoutDialogOpen(false)}
        onConfirm={() => {
          setLogoutLoading(true);
          setLogoutDialogOpen(false);
          logout();
          navigate(HEADER_PATHS.login);
          setLogoutLoading(false);
        }}
        loading={logoutLoading}
      />
    </>
  );
}
