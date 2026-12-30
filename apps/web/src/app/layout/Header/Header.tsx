import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import brandLogo from '../../../shared/assets/brand-logo.png';
import { mainNavItems } from '../../navigation';
import { useAuth } from '../../../shared/session/AuthContext';
import {
  getUnreadNotificationsCount,
  onUnreadNotificationsChanged,
} from '../../../shared/api/notifications';
import HeaderDesktopNav from './components/HeaderDesktopNav';
import HeaderLogoutDialog from '../../../shared/ui/common/HeaderLogoutDialog';
import HeaderProfileMenu from './components/HeaderProfileMenu';
import { HEADER_COPY } from './headerCopy';
import { HEADER_PATHS } from './headerConfig';
import { getInitials, isPathActive } from './headerUtils';
import {
  headerActionsSx,
  headerAppBarSx,
  headerAvatarButtonSx,
  headerAvatarSx,
  headerLogoSx,
  headerNotificationsBadgeSx,
  headerNotificationsButtonSx,
  headerToolbarSx,
  headerUserNameSx,
} from './Header.styled';

export default function Header() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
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

  const isActive = (path: string) => isPathActive(location.pathname, path);

  const refreshUnreadCount = useCallback(async (force = false) => {
    try {
      const data = await getUnreadNotificationsCount(force);
      setUnreadCount(data.unreadCount);
    } catch {
      // Mantém o último valor conhecido; falha silenciosa no header.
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
        // Mantém o último valor conhecido; falha silenciosa no header.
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

  const handleNavigate = (path: string) => {
    navigate(path);
  };

  const handleProfileMenuClose = () => setProfileAnchorEl(null);

  const handleMinhaConta = () => {
    handleProfileMenuClose();
    navigate(HEADER_PATHS.minhaConta);
  };

  const handleLogoutClick = () => {
    handleProfileMenuClose();
    setLogoutDialogOpen(true);
  };

  const handleLogoutConfirm = async () => {
    setLogoutLoading(true);
    try {
      setLogoutDialogOpen(false);
      logout();
      navigate(HEADER_PATHS.login);
    } finally {
      setLogoutLoading(false);
    }
  };

  return (
    <>
      <AppBar position="fixed" elevation={0} square sx={headerAppBarSx}>
        <Toolbar sx={headerToolbarSx}>
          <Box
            component="img"
            src={brandLogo}
            alt={HEADER_COPY.logoAlt}
            onClick={() => navigate(HEADER_PATHS.dashboard)}
            sx={headerLogoSx}
          />

          {!isMobile && (
            <HeaderDesktopNav
              items={mainNavItems}
              isActive={isActive}
              onNavigate={handleNavigate}
            />
          )}

          <Box sx={headerActionsSx}>
            {!isMobile && userDisplayName && (
              <Typography variant="body2" sx={headerUserNameSx}>
                {userDisplayName}
              </Typography>
            )}
            <Tooltip title={HEADER_COPY.notificationsTooltip}>
              <IconButton
                color="inherit"
                aria-label={HEADER_COPY.notificationsAria}
                onClick={() => navigate(HEADER_PATHS.notifications)}
                sx={headerNotificationsButtonSx}
              >
                <Badge
                  badgeContent={unreadCount}
                  color="error"
                  max={99}
                  sx={headerNotificationsBadgeSx}
                >
                  <NotificationsOutlinedIcon />
                </Badge>
              </IconButton>
            </Tooltip>
            <Tooltip title={HEADER_COPY.avatarTooltip}>
              <IconButton
                onClick={(event) => setProfileAnchorEl(event.currentTarget)}
                sx={headerAvatarButtonSx}
              >
                <Avatar sx={headerAvatarSx}>{userInitials}</Avatar>
              </IconButton>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>

      <HeaderProfileMenu
        anchorEl={profileAnchorEl}
        onClose={handleProfileMenuClose}
        userDisplayName={userDisplayName}
        userEmail={user?.email}
        onMinhaConta={handleMinhaConta}
        onLogout={handleLogoutClick}
      />

      <HeaderLogoutDialog
        open={logoutDialogOpen}
        onCancel={() => setLogoutDialogOpen(false)}
        onConfirm={handleLogoutConfirm}
        loading={logoutLoading}
      />
    </>
  );
}
