import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type {
  SharedShoppingItem,
  SharedShoppingList,
} from '@estoque/contracts';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import PaperShoppingList from '../../components/PaperShoppingList/PaperShoppingList';
import ShoppingListSpendEstimate from '../../components/ShoppingListSpendSummary/ShoppingListSpendSummary';
import {
  getSharedShoppingList,
  updateSharedShoppingListItem,
} from '../../api/share';
import { withItemChecked } from '../../lib/shoppingListItems';
import { ApiError, errorMessage } from '../../../../shared/api-client';
import { pageLoadingBoxSx } from '../../../../shared/ui/styles/pageStyles';
import { SHARED_SHOPPING_LIST_PAGE_COPY } from './sharedShoppingListPageCopy';
import {
  sharedBrandSx,
  sharedPageInnerSx,
  sharedPageRootSx,
} from './SharedShoppingListPage.styled';

export default function SharedShoppingListPage() {
  const { token = '' } = useParams();
  const [loading, setLoading] = useState(true);
  const [list, setList] = useState<SharedShoppingList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await getSharedShoppingList(token);
        if (!cancelled) setList(data.list);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 410) {
          setLoadError(SHARED_SHOPPING_LIST_PAGE_COPY.gone);
        } else if (err instanceof ApiError && err.status === 404) {
          setLoadError(SHARED_SHOPPING_LIST_PAGE_COPY.invalidLink);
        } else {
          setLoadError(
            errorMessage(err, SHARED_SHOPPING_LIST_PAGE_COPY.loadError),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleToggle = useCallback(
    async (item: SharedShoppingItem) => {
      if (!token || !item.id || busyId) return;
      const nextChecked = !item.checked;
      setBusyId(item.id);
      setList((prev) => prev && withItemChecked(prev, item.id, nextChecked));
      try {
        const data = await updateSharedShoppingListItem(
          token,
          item.id,
          nextChecked,
        );
        setList(data.list);
      } catch {
        setList((prev) => prev && withItemChecked(prev, item.id, item.checked));
      } finally {
        setBusyId(null);
      }
    },
    [token, busyId],
  );

  if (loading) {
    return (
      <Box sx={pageLoadingBoxSx}>
        <CircularProgress />
      </Box>
    );
  }

  if (loadError || !list) {
    return (
      <Box sx={sharedPageRootSx}>
        <Stack spacing={2} sx={sharedPageInnerSx} alignItems="flex-start">
          <Typography variant="h5" sx={sharedBrandSx}>
            {SHARED_SHOPPING_LIST_PAGE_COPY.brand}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {loadError || SHARED_SHOPPING_LIST_PAGE_COPY.loadError}
          </Typography>
        </Stack>
      </Box>
    );
  }

  const { items, stats, spendEstimate: spend } = list;

  return (
    <Box sx={sharedPageRootSx}>
      <Stack spacing={2} sx={sharedPageInnerSx}>
        <Box>
          <Typography variant="h5" sx={sharedBrandSx}>
            {SHARED_SHOPPING_LIST_PAGE_COPY.brand}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {SHARED_SHOPPING_LIST_PAGE_COPY.footerHint}
          </Typography>
        </Box>

        <Typography variant="body2" color="text.secondary">
          {SHARED_SHOPPING_LIST_PAGE_COPY.stats(stats.pending, stats.checked)}
        </Typography>

        {spend?.hasEstimate ? (
          <ShoppingListSpendEstimate spendEstimate={spend} />
        ) : null}

        {items.length ? (
          <PaperShoppingList
            title={list.title}
            items={items}
            onToggle={handleToggle}
            busyId={busyId}
            canToggle
            canDelete={false}
          />
        ) : (
          <Typography color="text.secondary">
            {SHARED_SHOPPING_LIST_PAGE_COPY.empty}
          </Typography>
        )}
      </Stack>
    </Box>
  );
}
