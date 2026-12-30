import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import {
  stockOutPreviewPath,
  stockOutQueue,
} from '../../../shared/api/inventory';
import {
  reviewQueuedStockOut,
  startOfflineSync,
  syncOfflineQueue,
  useQueuedStockOuts,
  warmOfflineCache,
} from '../../../shared/api/offline';
import { errorMessage } from '../../../shared/api-client';
import { formatQuantity } from '../../../shared/lib/unitLabels';
import { useAppSnackbar } from '../../../shared/lib/useAppSnackbar';
import type { QueuedStockOut } from '../../../shared/offline/stock-out-queue';
import { useOnline } from '../../../shared/offline/useOffline';
import ConfirmDialog from '../../../shared/ui/common/ConfirmDialog/ConfirmDialog';
import { OFFLINE_STATUS_COPY as COPY } from './offlineStatusCopy';

const describe = (entry: QueuedStockOut) =>
  entry.body.items
    .filter((item) => !item.excluded)
    .map((item) => `${item.name} (${formatQuantity(item.quantity, item.unit)})`)
    .join(', ');

export default function OfflineStatus() {
  const navigate = useNavigate();
  const { id: openDraft = '' } = useParams();
  const { success, error } = useAppSnackbar();
  const online = useOnline();
  const reviewing = stockOutQueue.reviewedBy(openDraft);
  const entries = useQueuedStockOuts().filter((e) => e.id !== reviewing);
  const [busy, setBusy] = useState(false);
  const [toDiscard, setToDiscard] = useState<QueuedStockOut | null>(null);

  useEffect(
    () => startOfflineSync((count) => success(COPY.synced(count))),
    [success],
  );

  const pending = entries.filter((e) => e.rejection === null);
  const rejected = entries.filter((e) => e.rejection !== null);

  const retry = async () => {
    setBusy(true);
    try {
      await warmOfflineCache();
      const synced = await syncOfflineQueue();
      if (synced) success(COPY.synced(synced));
    } finally {
      setBusy(false);
    }
  };

  const review = async (id: string) => {
    try {
      const draft = await reviewQueuedStockOut(id);
      navigate(stockOutPreviewPath(draft.id));
    } catch (err) {
      error(errorMessage(err, COPY.reviewError));
    }
  };

  const retryButton = (
    <Button color="inherit" size="small" disabled={busy} onClick={retry}>
      {COPY.retry}
    </Button>
  );

  if (online && !entries.length) return null;

  return (
    <Stack spacing={1} sx={{ mb: 2 }}>
      {!online && (
        <Alert severity="warning" role="status" action={retryButton}>
          {COPY.offline}
        </Alert>
      )}
      {pending.length > 0 && (
        <Alert
          severity="info"
          role="status"
          action={online ? retryButton : undefined}
        >
          <AlertTitle>{COPY.pending(pending.length)}</AlertTitle>
          {pending.map((entry) => (
            <Box key={entry.id}>
              {describe(entry)}{' '}
              <Button
                color="inherit"
                size="small"
                onClick={() => setToDiscard(entry)}
              >
                {COPY.discard}
              </Button>
            </Box>
          ))}
        </Alert>
      )}
      {rejected.map((entry) => (
        <Alert key={entry.id} severity="error">
          <AlertTitle>{COPY.rejected}</AlertTitle>
          {describe(entry)}: {entry.rejection}
          <Box>
            <Button
              color="inherit"
              size="small"
              onClick={() => review(entry.id)}
            >
              {COPY.review}
            </Button>
            <Button
              color="inherit"
              size="small"
              onClick={() => setToDiscard(entry)}
            >
              {COPY.discard}
            </Button>
          </Box>
        </Alert>
      ))}
      <ConfirmDialog
        open={Boolean(toDiscard)}
        onClose={() => setToDiscard(null)}
        title={COPY.discardTitle}
        description={
          toDiscard?.rejection ? COPY.discardRejected : COPY.discardPending
        }
        onConfirm={() => {
          if (toDiscard) stockOutQueue.discard(toDiscard.id);
          setToDiscard(null);
        }}
        confirmLabel={COPY.discard}
        cancelLabel={COPY.keep}
      />
    </Stack>
  );
}
