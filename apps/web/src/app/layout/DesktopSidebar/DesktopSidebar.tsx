import { useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import QrCodeScannerOutlinedIcon from '@mui/icons-material/QrCodeScannerOutlined';
import brandLogo from '../../../shared/assets/brand-logo.png';
import { useAuth } from '../../../shared/session/AuthContext';
import { APP_PATHS, desktopNavItems, isNavPathActive } from '../../navigation';

export const DESKTOP_SIDEBAR_WIDTH = 248;

export default function DesktopSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  return (
    <Box
      component="aside"
      sx={{
        position: 'fixed',
        inset: '0 auto 0 0',
        width: DESKTOP_SIDEBAR_WIDTH,
        bgcolor: 'primary.dark',
        color: 'common.white',
        display: 'flex',
        flexDirection: 'column',
        px: 2,
        py: 2.5,
        zIndex: 40,
      }}
    >
      <Box
        component="img"
        src={brandLogo}
        alt="Estoque Inteligente"
        onClick={() => navigate(APP_PATHS.home)}
        sx={{
          height: 40,
          width: 'auto',
          maxWidth: 200,
          objectFit: 'contain',
          cursor: 'pointer',
          alignSelf: 'flex-start',
          mb: 2,
        }}
      />
      <Button
        variant="contained"
        startIcon={<QrCodeScannerOutlinedIcon />}
        onClick={() => navigate(APP_PATHS.buy)}
        sx={{
          mb: 2,
          bgcolor: 'primary.main',
          '&:hover': { bgcolor: 'primary.light' },
        }}
      >
        Comprar
      </Button>
      <Box
        component="nav"
        sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}
      >
        {desktopNavItems.map((item) => {
          const Icon = item.icon;
          const active = isNavPathActive(location.pathname, item.path);
          return (
            <Button
              key={item.path}
              onClick={() => navigate(item.path)}
              startIcon={<Icon />}
              sx={{
                justifyContent: 'flex-start',
                color: 'common.white',
                bgcolor: active ? 'rgba(255,255,255,0.16)' : 'transparent',
                fontWeight: active ? 800 : 600,
                px: 1.5,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
              }}
            >
              {item.label}
            </Button>
          );
        })}
      </Box>
      <Box sx={{ mt: 'auto', pt: 2 }}>
        <Typography variant="body2" sx={{ opacity: 0.85, px: 1 }}>
          {user?.name || 'Conta'}
        </Typography>
      </Box>
    </Box>
  );
}
