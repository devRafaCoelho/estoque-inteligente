import { Outlet } from 'react-router-dom';
import Box from '@mui/material/Box';
import FloatingBottomNav from '../FloatingBottomNav/FloatingBottomNav';
import DesktopSidebar, {
  DESKTOP_SIDEBAR_WIDTH,
} from '../DesktopSidebar/DesktopSidebar';
import AppTopBar from '../AppTopBar/AppTopBar';
import OfflineStatus from '../OfflineStatus/OfflineStatus';
import { useShellMode } from '../../../shared/lib/useShellMode';

export default function AppLayout() {
  const shellMode = useShellMode();
  const touch = shellMode === 'touch';

  return (
    <Box sx={{ minHeight: '100dvh', background: 'transparent' }}>
      {touch ? <AppTopBar /> : <DesktopSidebar />}
      <Box
        sx={{
          ml: touch ? 0 : `${DESKTOP_SIDEBAR_WIDTH}px`,
          minHeight: '100dvh',
        }}
      >
        <Box
          component="main"
          sx={{
            width: '100%',
            maxWidth: touch ? 720 : 960,
            mx: 'auto',
            px: { xs: 2, sm: 3 },
            pt: { xs: 1.5, sm: 3 },
            pb: touch ? 'calc(6.5rem + var(--safe-bottom))' : 3,
          }}
        >
          <OfflineStatus />
          <Outlet />
        </Box>
      </Box>
      {touch ? <FloatingBottomNav /> : null}
    </Box>
  );
}
