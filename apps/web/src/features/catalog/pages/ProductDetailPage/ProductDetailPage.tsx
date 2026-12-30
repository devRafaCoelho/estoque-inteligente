import { useDataVersion } from '../../../../shared/api/offline';
import { useOnline } from '../../../../shared/offline/useOffline';
import type { ProductDetail } from '@estoque/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import IconButton from '@mui/material/IconButton';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  deleteProduct,
  getProductById,
  updateProduct,
} from '../../../../shared/api/catalog';
import StockStatusChip from '../../../../shared/ui/common/StockStatusChip/StockStatusChip';
import LoadingButton from '../../../../shared/ui/common/LoadingButton/LoadingButton';
import ConsumeProductDialog from '../../components/ConsumeProductDialog/ConsumeProductDialog';
import RestockProductDialog from '../../components/RestockProductDialog/RestockProductDialog';
import ProductFormDialog from '../../components/ProductFormDialog/ProductFormDialog';
import ConfirmDialog from '../../../../shared/ui/common/ConfirmDialog/ConfirmDialog';
import { PRODUCT_FORM_DIALOG_COPY } from '../../components/ProductFormDialog/productFormDialogConfig';
import { categoryLabel } from '../../../../shared/lib/categoryLabels';
import { formatMoney } from '../../../../shared/lib/money';
import { formatQuantity } from '../../../../shared/lib/unitLabels';
import {
  useOpenStockDraft,
  useSubmissionLock,
} from '../../hooks/useStockDraft';
import {
  buildUpdateProductPayload,
  productToFormValues,
} from '../../lib/productForm';
import type { ProductFormValues } from '../../lib/productSchema';
import {
  consumeSourceFor,
  planConsumption,
  planMarkOut,
  planQuantityAdjustment,
  planRestock,
  resolveSuggestedConsume,
  type ConsumeSource,
} from '../../lib/stockDrafts';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import { errorMessage } from '../../../../shared/api-client';
import {
  pageLoadingBoxSx,
  pageToolbarRowSx,
  pageBackHeaderSx,
  pageHeaderSubtitleSx,
} from '../../../../shared/ui/styles/pageStyles';
import { PRODUCT_DETAIL_COPY } from './productDetailCopy';
import { PRODUCT_DETAIL_CONFIG } from './productDetailConfig';
import {
  pageStackSpacing,
  actionsRowSx,
  actionsRowSpacing,
  quantityTitleSx,
  notesSx,
  historyTitleSx,
  movementItemSx,
} from './ProductDetailPage.styled';

export default function ProductDetailPage() {
  const { id = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const locationState: unknown = location.state;
  const navigate = useNavigate();
  const { success, error } = useAppSnackbar();
  const openStockDraft = useOpenStockDraft();
  const dataVersion = useDataVersion();
  const online = useOnline();
  const runExclusive = useSubmissionLock();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [consumeOpen, setConsumeOpen] = useState(false);
  const [restockOpen, setRestockOpen] = useState(false);
  const [suggestedConsumeQty, setSuggestedConsumeQty] = useState<number | null>(
    null,
  );
  // Guardada porque `?baixa=1` sai da URL assim que o diálogo abre.
  const [consumeSource, setConsumeSource] = useState<ConsumeSource>('manual');
  const [markingOut, setMarkingOut] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const editInitialValues = useMemo(
    () => productToFormValues(product),
    [product],
  );

  // `navigate` muda a cada alteração da URL e não deve recarregar o produto.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const data = await getProductById(id);
        if (active) setProduct(data.product);
      } catch (err) {
        if (!active) return;
        error(errorMessage(err, PRODUCT_DETAIL_COPY.loadError));
        navigateRef.current(PRODUCT_DETAIL_CONFIG.paths.list);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, error, dataVersion]);

  useEffect(() => {
    if (loading || !product) return;
    const source = consumeSourceFor(searchParams);
    if (source !== 'nudge') return;
    if (product.quantity > 0) {
      setSuggestedConsumeQty(
        resolveSuggestedConsume(searchParams, locationState),
      );
      setConsumeSource(source);
      setConsumeOpen(true);
    }
    const next = new URLSearchParams(searchParams);
    next.delete('baixa');
    next.delete('qty');
    setSearchParams(next, { replace: true });
  }, [loading, product, searchParams, setSearchParams, locationState]);

  const closeConsume = () => {
    setConsumeOpen(false);
    setSuggestedConsumeQty(null);
    setConsumeSource('manual');
  };

  const handleConsume = async (quantity: number) => {
    if (!product) return false;
    let opened = false;
    await runExclusive(async () => {
      try {
        await openStockDraft({
          kind: 'stockOut',
          body: planConsumption(product, quantity, consumeSource),
        });
        opened = true;
      } catch (err) {
        error(errorMessage(err, PRODUCT_DETAIL_COPY.consumeError));
      }
    });
    return opened;
  };

  const handleRestock = async (quantity: number, unitPrice: number | null) => {
    if (!product) return false;
    if (!online) {
      error(PRODUCT_DETAIL_COPY.restockOffline);
      return false;
    }
    const body = planRestock(product, quantity, unitPrice);
    if (!body) return false;
    let opened = false;
    await runExclusive(async () => {
      try {
        await openStockDraft({ kind: 'intake', body });
        opened = true;
      } catch (err) {
        error(errorMessage(err, PRODUCT_DETAIL_COPY.restockError));
      }
    });
    return opened;
  };

  const handleMarkOut = () => {
    const draft = product && planMarkOut(product);
    if (!draft) return;
    void runExclusive(async () => {
      setMarkingOut(true);
      try {
        await openStockDraft({ kind: 'stockOut', body: draft });
      } catch (err) {
        error(errorMessage(err, PRODUCT_DETAIL_COPY.markOutError));
      } finally {
        setMarkingOut(false);
      }
    });
  };

  const handleEditSubmit = (values: ProductFormValues) =>
    runExclusive(async () => {
      if (!product) return;
      let saved: ProductDetail;
      try {
        const data = await updateProduct(
          product.id,
          buildUpdateProductPayload(values),
        );
        saved = data.product;
      } catch (err) {
        error(errorMessage(err, PRODUCT_DETAIL_COPY.updateError));
        return;
      }

      const plan = planQuantityAdjustment(
        saved,
        Number(values.quantity),
        product.quantity,
      );
      if (!plan) {
        success(PRODUCT_DETAIL_COPY.updateSuccess);
      } else {
        try {
          await openStockDraft(plan);
          success(PRODUCT_DETAIL_COPY.updateReviewNext);
        } catch {
          error(PRODUCT_DETAIL_COPY.updateDraftError);
        }
      }
      // Só agora, para o formulário não ser reiniciado durante o envio.
      setProduct(saved);
      setEditOpen(false);
    });

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await deleteProduct(id);
      success(PRODUCT_DETAIL_COPY.deleteSuccess);
      setDeleteOpen(false);
      navigate(PRODUCT_DETAIL_CONFIG.paths.list);
    } catch (err) {
      error(errorMessage(err, PRODUCT_DETAIL_COPY.deleteError));
    } finally {
      setDeleting(false);
    }
  };

  if (loading || !product) {
    return (
      <Box sx={pageLoadingBoxSx}>
        <CircularProgress />
      </Box>
    );
  }

  const { movementTypes, locale } = PRODUCT_DETAIL_CONFIG;

  return (
    <Stack spacing={pageStackSpacing}>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={pageToolbarRowSx}
      >
        <IconButton onClick={() => navigate(PRODUCT_DETAIL_CONFIG.paths.list)}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" sx={pageBackHeaderSx}>
          {product.name}
        </Typography>
        <StockStatusChip status={product.stockStatus} />
      </Stack>

      <Box>
        <Typography variant="h3" sx={quantityTitleSx}>
          {formatQuantity(product.quantity, product.unit)}
        </Typography>
        <Typography sx={pageHeaderSubtitleSx}>
          {categoryLabel(product.category)} · {PRODUCT_DETAIL_COPY.minPrefix}{' '}
          {formatQuantity(product.minQuantity, product.unit)}
        </Typography>
        <Typography sx={pageHeaderSubtitleSx}>
          {product.avgUnitPrice != null && product.avgUnitPrice >= 0
            ? PRODUCT_DETAIL_COPY.unitPriceLabel(
                formatMoney(product.avgUnitPrice),
              )
            : PRODUCT_DETAIL_COPY.unitPriceEmpty}
        </Typography>
        <Typography sx={pageHeaderSubtitleSx}>
          {product.repurchaseDays
            ? PRODUCT_DETAIL_COPY.repurchaseLabel(product.repurchaseDays)
            : PRODUCT_DETAIL_COPY.repurchaseEmpty}
        </Typography>
        {product.notes && (
          <Typography sx={{ ...notesSx, ...pageHeaderSubtitleSx }}>
            {product.notes}
          </Typography>
        )}
      </Box>

      <Stack direction={actionsRowSx.direction} spacing={actionsRowSpacing}>
        <Button
          variant="contained"
          disabled={product.quantity <= 0 || markingOut}
          onClick={() => {
            setSuggestedConsumeQty(null);
            setConsumeSource('manual');
            setConsumeOpen(true);
          }}
          sx={{ minHeight: 48 }}
        >
          {PRODUCT_DETAIL_COPY.consumeAction}
        </Button>
        <LoadingButton
          variant="outlined"
          color="error"
          loading={markingOut}
          disabled={product.quantity <= 0}
          onClick={handleMarkOut}
          sx={{ minHeight: 48 }}
        >
          {PRODUCT_DETAIL_COPY.markOutAction}
        </LoadingButton>
        <Button
          variant="outlined"
          disabled={markingOut}
          onClick={() => {
            if (!online) {
              error(PRODUCT_DETAIL_COPY.restockOffline);
              return;
            }
            setRestockOpen(true);
          }}
          sx={{ minHeight: 48 }}
        >
          {PRODUCT_DETAIL_COPY.restockAction}
        </Button>
      </Stack>
      <Stack direction="row" spacing={1}>
        <Button
          variant="text"
          disabled={markingOut}
          onClick={() => setEditOpen(true)}
        >
          {PRODUCT_DETAIL_COPY.editAction}
        </Button>
        <Button
          variant="text"
          color="error"
          disabled={markingOut}
          onClick={() => setDeleteOpen(true)}
        >
          {PRODUCT_DETAIL_COPY.deleteAction}
        </Button>
      </Stack>

      <Divider />

      <Box>
        <Typography variant="h6" sx={historyTitleSx}>
          {PRODUCT_DETAIL_COPY.historyTitle}
        </Typography>
        {product.movements.length === 0 ? (
          <Typography color="text.secondary">
            {online
              ? PRODUCT_DETAIL_COPY.historyEmpty
              : PRODUCT_DETAIL_COPY.historyOffline}
          </Typography>
        ) : (
          <List disablePadding>
            {product.movements.map((m) => {
              const sign =
                m.type === movementTypes.in
                  ? PRODUCT_DETAIL_COPY.movementIn
                  : m.type === movementTypes.out
                    ? PRODUCT_DETAIL_COPY.movementOut
                    : PRODUCT_DETAIL_COPY.movementAdjust;
              return (
                <ListItem key={m.id} divider sx={movementItemSx}>
                  <ListItemText
                    primary={`${sign}${formatQuantity(m.quantity, m.unit)}`}
                    secondary={`${m.note || m.type} · ${new Date(m.createdAt).toLocaleString(locale)}`}
                  />
                </ListItem>
              );
            })}
          </List>
        )}
      </Box>

      <ConsumeProductDialog
        open={consumeOpen}
        onClose={closeConsume}
        product={product}
        initialQuantity={suggestedConsumeQty}
        onConfirm={handleConsume}
      />

      <RestockProductDialog
        open={restockOpen}
        onClose={() => setRestockOpen(false)}
        product={product}
        onConfirm={handleRestock}
      />

      <ProductFormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditSubmit}
        initialValues={editInitialValues}
        isEditing
        submitLabel={PRODUCT_FORM_DIALOG_COPY.save}
        quantityHelper={PRODUCT_FORM_DIALOG_COPY.quantityEditHelper}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        title={PRODUCT_DETAIL_COPY.deleteConfirmTitle}
        description={PRODUCT_DETAIL_COPY.deleteConfirmDescription(product.name)}
        onConfirm={handleDeleteConfirm}
        confirmLoading={deleting}
        confirmLabel={PRODUCT_DETAIL_COPY.deleteConfirmLabel}
        cancelLabel={PRODUCT_DETAIL_COPY.deleteCancelLabel}
      />
    </Stack>
  );
}
