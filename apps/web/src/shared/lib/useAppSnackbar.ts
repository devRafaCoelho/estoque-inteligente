import { useSnackbar, type SnackbarMessage } from 'notistack';
import { useCallback } from 'react';

export function useAppSnackbar() {
  const { enqueueSnackbar } = useSnackbar();

  const success = useCallback(
    (message: SnackbarMessage) =>
      enqueueSnackbar(message, { variant: 'success' }),
    [enqueueSnackbar],
  );
  const error = useCallback(
    (message: SnackbarMessage) =>
      enqueueSnackbar(message, { variant: 'error' }),
    [enqueueSnackbar],
  );
  const info = useCallback(
    (message: SnackbarMessage) => enqueueSnackbar(message, { variant: 'info' }),
    [enqueueSnackbar],
  );

  return { success, error, info };
}
