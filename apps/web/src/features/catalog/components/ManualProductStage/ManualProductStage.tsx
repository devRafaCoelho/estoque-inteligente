import type { ProductBatchResponse } from '@estoque/contracts';
import { useMemo, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../../shared/ui/common/ConfirmDialog/ConfirmDialog';
import EmptyState from '../../../../shared/ui/common/EmptyState/EmptyState';
import LoadingButton from '../../../../shared/ui/common/LoadingButton/LoadingButton';
import ProductFormDialog from '../ProductFormDialog/ProductFormDialog';
import { PRODUCT_FORM_DIALOG_COPY } from '../ProductFormDialog/productFormDialogConfig';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import { errorMessage, newId } from '../../../../shared/api-client';
import { createProductsBatch } from '../../../../shared/api/catalog';
import { categoryLabel } from '../../../../shared/lib/categoryLabels';
import {
  useOpenStockDraft,
  useSubmissionLock,
} from '../../hooks/useStockDraft';
import {
  buildCreateProductsBatchPayload,
  productToFormValues,
  toStagedProduct,
  type StagedProduct,
} from '../../lib/productForm';
import type { ProductFormValues } from '../../lib/productSchema';
import {
  failedStagedItems,
  hasStagedQuantity,
  normalizeProductName,
  planInitialIntake,
} from '../../lib/stockDrafts';
import { unitLabel } from '../../../../shared/lib/unitLabels';
import { pageSectionTitleSx } from '../../../../shared/ui/styles/pageStyles';
import { MANUAL_PRODUCT_STAGE_CONFIG } from './manualProductStageConfig';
import { MANUAL_PRODUCT_STAGE_COPY } from './manualProductStageCopy';
import {
  addProductButtonSx,
  stageItemActionsSx,
  stageItemContentSx,
  stageItemSx,
  stageListSpacing,
} from './ManualProductStage.styled';

export interface ManualProductStageProps {
  onSaved?: () => void;
  disabled?: boolean;
  showIntro?: boolean;
}

/**
 * Fluxo de cadastro manual (lista staged + dialog).
 * Usado em `/produtos/novo` e na aba Manual de `/entrada`.
 */
export default function ManualProductStage({
  onSaved,
  disabled = false,
  showIntro = true,
}: ManualProductStageProps) {
  const { success, error } = useAppSnackbar();
  const openStockDraft = useOpenStockDraft();
  const runExclusive = useSubmissionLock();
  const [staged, setStaged] = useState<StagedProduct[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StagedProduct | null>(null);
  const [itemToRemove, setItemToRemove] = useState<StagedProduct | null>(null);
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(editingItem);
  const formInitialValues = useMemo<ProductFormValues>(
    () =>
      editingItem
        ? productToFormValues(editingItem)
        : { ...MANUAL_PRODUCT_STAGE_CONFIG.defaultValues },
    [editingItem],
  );

  const openCreateForm = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const openEditForm = (item: StagedProduct) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingItem(null);
  };

  const handleFormSubmit = (values: ProductFormValues) => {
    const nameKey = normalizeProductName(values.name);
    const editingId = editingItem?.id ?? null;
    const duplicate = staged.some(
      (item) =>
        item.id !== editingId && normalizeProductName(item.name) === nameKey,
    );
    if (duplicate) {
      error(MANUAL_PRODUCT_STAGE_COPY.duplicateInStage);
      return;
    }

    if (editingId) {
      const updated = toStagedProduct(editingId, values);
      setStaged((prev) =>
        prev.map((item) => (item.id === editingId ? updated : item)),
      );
    } else {
      const added = toStagedProduct(newId(), values);
      setStaged((prev) => [...prev, added]);
    }
    closeForm();
  };

  const confirmRemoveItem = () => {
    if (!itemToRemove) return;
    const { id } = itemToRemove;
    setStaged((prev) => prev.filter((item) => item.id !== id));
    if (editingItem?.id === id) closeForm();
    setItemToRemove(null);
  };

  const saveStaged = async (items: StagedProduct[]) => {
    let result: ProductBatchResponse;
    try {
      result = await createProductsBatch(
        buildCreateProductsBatchPayload(items),
      );
    } catch (err) {
      error(errorMessage(err, MANUAL_PRODUCT_STAGE_COPY.error));
      return;
    }

    const failures = result.errors.map(
      (entry) => `${entry.name}: ${entry.error}`,
    );
    if (result.createdCount === 0) {
      failures.forEach((message) => error(message));
      if (!failures.length) error(MANUAL_PRODUCT_STAGE_COPY.error);
      return;
    }

    // Os criados saem da lista já aqui, mesmo que o rascunho falhe depois.
    const allCreated = result.errorCount === 0;
    setStaged(allCreated ? [] : failedStagedItems(items, result.errors));
    const partialMessage = MANUAL_PRODUCT_STAGE_COPY.partialSuccess(
      result.createdCount,
      result.errorCount,
    );

    const draft = planInitialIntake(items, result.created);
    if (!draft) {
      success(
        allCreated
          ? MANUAL_PRODUCT_STAGE_COPY.successAll(result.createdCount)
          : partialMessage,
      );
      failures.forEach((message) => error(message));
      if (allCreated) onSaved?.();
      return;
    }

    // Um único aviso, para os erros não ficarem na fila ao trocar de tela.
    if (failures.length) error(failures.join(' · '));
    try {
      await openStockDraft({ kind: 'intake', body: draft });
      success(
        allCreated
          ? MANUAL_PRODUCT_STAGE_COPY.reviewNext(result.createdCount)
          : partialMessage,
      );
    } catch {
      error(MANUAL_PRODUCT_STAGE_COPY.draftError(result.createdCount));
      if (allCreated) onSaved?.();
    }
  };

  const saveAll = () => {
    if (!staged.length || disabled) return;
    void runExclusive(async () => {
      setSaving(true);
      try {
        await saveStaged(staged);
      } finally {
        setSaving(false);
      }
    });
  };

  const busy = Boolean(disabled || saving);

  return (
    <Stack spacing={2}>
      {showIntro && (
        <Box>
          <Typography fontWeight={700}>
            {MANUAL_PRODUCT_STAGE_COPY.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {MANUAL_PRODUCT_STAGE_COPY.hint}
          </Typography>
        </Box>
      )}

      <Button
        type="button"
        variant="outlined"
        size="large"
        startIcon={<AddIcon />}
        onClick={openCreateForm}
        disabled={busy}
        sx={addProductButtonSx}
      >
        {MANUAL_PRODUCT_STAGE_COPY.addProduct}
      </Button>

      <Box>
        <Typography sx={pageSectionTitleSx}>
          {MANUAL_PRODUCT_STAGE_COPY.stageTitle}
          {staged.length ? ` (${staged.length})` : ''}
        </Typography>
        {staged.length === 0 ? (
          <EmptyState
            size="sm"
            icon={Inventory2OutlinedIcon}
            title={MANUAL_PRODUCT_STAGE_COPY.stageEmptyTitle}
            description={MANUAL_PRODUCT_STAGE_COPY.stageEmptyDescription}
          />
        ) : (
          <Stack spacing={stageListSpacing}>
            {staged.map((item) => (
              <Box key={item.id} sx={stageItemSx}>
                <Box sx={stageItemContentSx}>
                  <Typography fontWeight={700} noWrap>
                    {item.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {categoryLabel(item.category)} · {item.quantity}{' '}
                    {unitLabel(item.unit)} · mín. {item.minQuantity}
                    {item.repurchaseDays
                      ? ` · recompra ${item.repurchaseDays}d`
                      : ''}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={0.25} sx={stageItemActionsSx}>
                  <IconButton
                    size="small"
                    color="primary"
                    disabled={busy}
                    onClick={() => openEditForm(item)}
                    aria-label={MANUAL_PRODUCT_STAGE_COPY.editItem}
                  >
                    <EditOutlinedIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    disabled={busy}
                    onClick={() => setItemToRemove(item)}
                    aria-label={MANUAL_PRODUCT_STAGE_COPY.removeItem}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
      </Box>

      <LoadingButton
        type="button"
        variant="contained"
        size="large"
        loading={saving}
        disabled={!staged.length || disabled}
        onClick={saveAll}
      >
        {hasStagedQuantity(staged)
          ? MANUAL_PRODUCT_STAGE_COPY.saveAndReview(staged.length)
          : MANUAL_PRODUCT_STAGE_COPY.saveAll(staged.length)}
      </LoadingButton>

      <ProductFormDialog
        open={formOpen}
        onClose={closeForm}
        onSubmit={handleFormSubmit}
        initialValues={formInitialValues}
        isEditing={isEditing}
        quantityHelper={PRODUCT_FORM_DIALOG_COPY.quantityCreateHelper}
      />

      <ConfirmDialog
        open={Boolean(itemToRemove)}
        onClose={() => setItemToRemove(null)}
        title={MANUAL_PRODUCT_STAGE_COPY.deleteConfirmTitle}
        description={
          itemToRemove
            ? MANUAL_PRODUCT_STAGE_COPY.deleteConfirmDescription(
                itemToRemove.name,
              )
            : ''
        }
        onConfirm={confirmRemoveItem}
        confirmLabel={MANUAL_PRODUCT_STAGE_COPY.deleteConfirmLabel}
        cancelLabel={MANUAL_PRODUCT_STAGE_COPY.deleteCancelLabel}
      />
    </Stack>
  );
}
