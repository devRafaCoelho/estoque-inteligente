import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { useNavigate } from 'react-router-dom';
import { authSessionBootBoxSx } from '../../AuthSessionGuard/AuthSessionGuard.styled';
import { useAuth } from '../../../shared/session/AuthContext';
import StatusPage from '../../../shared/ui/StatusPage/StatusPage';
import { STATUS_PAGE_COPY } from '../../../shared/ui/StatusPage/statusPageCopy';
import { notFoundAction } from './notFoundAction';

export default function NotFoundPage() {
  const { isAuthenticated, booting } = useAuth();
  const navigate = useNavigate();
  const action = notFoundAction(isAuthenticated);

  if (booting) {
    return (
      <Box sx={authSessionBootBoxSx}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <StatusPage
      title={STATUS_PAGE_COPY.notFound.title}
      subtitle={STATUS_PAGE_COPY.notFound.subtitle}
      actions={
        <Button
          variant="contained"
          fullWidth
          onClick={() => navigate(action.path)}
        >
          {action.label}
        </Button>
      }
    />
  );
}
