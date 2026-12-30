import DeleteForeverOutlinedIcon from '@mui/icons-material/DeleteForeverOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteMyAccount } from '../../../../../shared/api/account';
import { errorMessage } from '../../../../../shared/api-client';
import { useAppSnackbar } from '../../../../../shared/lib/useAppSnackbar';
import { useAuth } from '../../../../../shared/session/AuthContext';
import LoadingButton from '../../../../../shared/ui/common/LoadingButton/LoadingButton';
import { cancelConfirmDialogActionsSx } from '../../../../../shared/ui/styles/dialogStyles';
import {
  DELETE_ACCOUNT_CONFIRMATION,
  deleteAccountAndSignOut,
  isDeleteAccountConfirmed,
} from '../../../lib/deleteAccount';
import { MY_ACCOUNT_CONFIG } from '../myAccountConfig';
import { DELETE_ACCOUNT_COPY as COPY } from '../myAccountCopy';
import {
  deleteAccountButtonSx,
  deleteAccountCardSx,
  sectionCardContentSx,
} from '../MyAccountPage.styled';

export default function DeleteAccountSection() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();
  const { success } = useAppSnackbar();
  const theme = useTheme();
  const isCompact = useMediaQuery(theme.breakpoints.down('md'));
  const titleId = useId();
  const descriptionId = useId();

  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState('');

  const confirmed = isDeleteAccountConfirmed(confirmation);

  const openDialog = () => {
    setConfirmation('');
    setFailure('');
    setOpen(true);
  };

  const closeDialog = () => {
    if (!deleting) setOpen(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!confirmed || deleting) return;
    setDeleting(true);
    setFailure('');
    try {
      await deleteAccountAndSignOut(confirmation, {
        deleteAccount: deleteMyAccount,
        clearSession,
        onDeleted: () => {
          success(COPY.success);
          navigate(MY_ACCOUNT_CONFIG.paths.login, { replace: true });
        },
      });
    } catch (err) {
      setFailure(errorMessage(err, COPY.error));
      setDeleting(false);
    }
  };

  return (
    <Card sx={deleteAccountCardSx}>
      <CardContent sx={sectionCardContentSx}>
        <Typography variant="h6" fontWeight={700} color="error">
          {COPY.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {COPY.description}
        </Typography>
        <Button
          variant="outlined"
          color="error"
          startIcon={<DeleteForeverOutlinedIcon />}
          onClick={openDialog}
          sx={deleteAccountButtonSx}
        >
          {COPY.action}
        </Button>
      </CardContent>

      <Dialog
        open={open}
        onClose={closeDialog}
        maxWidth="xs"
        fullWidth
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        slotProps={{
          paper: { component: 'form', onSubmit: handleSubmit },
        }}
      >
        <DialogTitle id={titleId}>{COPY.dialogTitle}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography id={descriptionId} variant="body2">
              {COPY.warning}
            </Typography>
            {failure ? (
              <Alert severity="error" role="alert">
                {failure}
              </Alert>
            ) : null}
            <TextField
              autoFocus
              fullWidth
              autoComplete="off"
              label={COPY.confirmLabel(DELETE_ACCOUNT_CONFIRMATION)}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              disabled={deleting}
              slotProps={{
                htmlInput: { autoCapitalize: 'characters', spellCheck: false },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={cancelConfirmDialogActionsSx} disableSpacing>
          <Button
            type="button"
            variant="outlined"
            onClick={closeDialog}
            disabled={deleting}
            fullWidth={isCompact}
          >
            {COPY.cancel}
          </Button>
          <LoadingButton
            type="submit"
            color="error"
            variant="contained"
            loading={deleting}
            disabled={!confirmed}
            fullWidth={isCompact}
          >
            {COPY.confirm}
          </LoadingButton>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
