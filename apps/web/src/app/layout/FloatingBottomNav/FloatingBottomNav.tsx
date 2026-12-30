import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import {
  bottomNavItems,
  moreMenuItems,
  resolveBottomNavId,
} from '../../navigation';
import { navTransitionMs } from '../../../shared/lib/shellMode';
import {
  useKeyboardOpen,
  usePrefersReducedMotion,
} from '../../../shared/lib/useShellMode';

const COPY = {
  moreTitle: 'Mais',
  closeAria: 'Fechar menu',
  navAria: 'Navegação principal',
};

export default function FloatingBottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const keyboardOpen = useKeyboardOpen();
  const reduceMotion = usePrefersReducedMotion();
  const [moreOpen, setMoreOpen] = useState(false);
  const activeId = resolveBottomNavId(location.pathname);
  const transition = `${navTransitionMs(reduceMotion)}ms ease`;

  if (keyboardOpen) return null;

  return (
    <>
      <Box
        aria-hidden
        sx={{
          pointerEvents: 'none',
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          height: 'calc(6.5rem + var(--safe-bottom))',
          background:
            'linear-gradient(to top, rgba(14,42,28,0.96), rgba(18,54,38,0.55), transparent)',
          zIndex: 30,
        }}
      />
      <Box
        component="nav"
        aria-label={COPY.navAria}
        sx={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 40,
          px: 1.5,
          pb: 'calc(0.5rem + var(--safe-bottom))',
          pointerEvents: 'none',
        }}
      >
        <Box
          sx={{
            pointerEvents: 'auto',
            mx: 'auto',
            maxWidth: 440,
            height: 64,
            display: 'flex',
            alignItems: 'stretch',
            px: 0.75,
            borderRadius: 999,
            border: '1px solid',
            borderColor: 'rgba(251,248,240,0.12)',
            bgcolor: 'rgba(20,52,38,0.92)',
            backdropFilter: 'blur(16px)',
            boxShadow: '0 12px 32px -12px rgba(6,32,22,0.55)',
          }}
        >
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const selected = activeId === item.id;
            return (
              <Box
                key={item.id}
                component="button"
                type="button"
                aria-current={selected ? 'page' : undefined}
                aria-label={item.label}
                onClick={() => {
                  if (item.action === 'more') {
                    setMoreOpen(true);
                    return;
                  }
                  if (item.path) navigate(item.path);
                }}
                sx={{
                  flex: 1,
                  minWidth: 44,
                  minHeight: 44,
                  border: 0,
                  background: 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.25,
                  color: selected ? 'primary.light' : 'text.secondary',
                  fontFamily: 'inherit',
                  transition,
                }}
              >
                <Box
                  sx={{
                    width: item.prominent ? 44 : 28,
                    height: item.prominent ? 44 : 28,
                    mt: item.prominent ? -2.25 : 0,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: item.prominent
                      ? selected
                        ? 'primary.main'
                        : 'primary.main'
                      : selected
                        ? 'rgba(61,190,115,0.18)'
                        : 'transparent',
                    color: item.prominent ? 'primary.contrastText' : 'inherit',
                    boxShadow: item.prominent
                      ? '0 8px 18px rgba(15,61,40,0.28)'
                      : 'none',
                    transition,
                  }}
                >
                  <Icon fontSize={item.prominent ? 'small' : 'medium'} />
                </Box>
                <Typography
                  component="span"
                  sx={{
                    fontSize: '0.68rem',
                    fontWeight: selected ? 800 : 700,
                    lineHeight: 1,
                  }}
                >
                  {item.label}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Box>

      <Drawer
        anchor="bottom"
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        PaperProps={{
          sx: {
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            pb: 'var(--safe-bottom)',
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            pt: 1.5,
            pb: 0.5,
          }}
        >
          <Typography variant="subtitle1" fontWeight={800}>
            {COPY.moreTitle}
          </Typography>
          <IconButton
            onClick={() => setMoreOpen(false)}
            aria-label={COPY.closeAria}
            size="small"
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <List sx={{ py: 1 }}>
          {moreMenuItems.map((item) => {
            const Icon = item.icon;
            return (
              <ListItemButton
                key={item.path}
                onClick={() => {
                  setMoreOpen(false);
                  navigate(item.path);
                }}
                sx={{ minHeight: 48 }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  <Icon />
                </ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            );
          })}
        </List>
      </Drawer>
    </>
  );
}
