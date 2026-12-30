import type { IntakeSummary } from '@estoque/contracts';
import { useCallback, useEffect, useState } from 'react';
import {
  Link as RouterLink,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DraftsOutlinedIcon from '@mui/icons-material/DraftsOutlined';
import { useZodForm } from '../../../../shared/lib/form';
import { textParseSchema, type TextParseForm } from '../../lib/textParseSchema';
import {
  cancelIntake,
  clearIntakeDrafts,
  listIntakes,
  parseIntakeImage,
  parseIntakeNfQr,
  parseIntakeText,
} from '../../../../shared/api/inventory';
import { buildIntakeParsePayload } from '../../lib/intakeForm';
import ConfirmDialog from '../../../../shared/ui/common/ConfirmDialog/ConfirmDialog';
import LoadingButton from '../../../../shared/ui/common/LoadingButton/LoadingButton';
import IntakeModeTabs from '../../components/IntakeModeTabs/IntakeModeTabs';
import type { IntakeMode } from '../../components/IntakeModeTabs/intakeModeTabsConfig';
import type { NfQrPayload } from '../../lib/nfQrPayload';
import IntakePhotoPanel from '../../components/IntakePhotoPanel/IntakePhotoPanel';
import { INTAKE_PHOTO_CONFIG } from '../../components/IntakePhotoPanel/intakePhotoConfig';
import ManualProductStage from '../../../catalog/components/ManualProductStage/ManualProductStage';
import SpeechTextField from '../../../../shared/ui/voice/SpeechRecordButton/SpeechTextField';
import { useAppSnackbar } from '../../../../shared/lib/useAppSnackbar';
import { useAuth } from '../../../../shared/session/AuthContext';
import { errorMessage } from '../../../../shared/api-client';
import { updateMe } from '../../../../shared/api/account';
import { resolveOcrError, withTimeout } from '../../lib/ocrError';
import { platform } from '../../../../platform';
import { resolveNfError } from '../../lib/nfError';
import { useOnline } from '../../../../shared/offline/useOffline';
import { pageHeaderSubtitleSx } from '../../../../shared/ui/styles/pageStyles';
import {
  formatIntakeDraftTitle,
  formatIntakeDraftUpdatedAt,
  INTAKE_PAGE_COPY,
} from './intakePageCopy';
import { INTAKE_PAGE_CONFIG } from './intakePageConfig';
import { resolveInitialMode, shouldStartInQr } from '../../lib/intakeMode';
import {
  draftItemBodySx,
  draftItemMetaSx,
  draftItemSx,
  draftsHeaderIconSx,
  draftsHeaderRowSx,
  draftsHeaderTitleRowSx,
  draftsHeaderTitleSx,
  draftsSectionSpacing,
  intakeFormStackSpacing,
  textModeStackSpacing,
  voiceHintSx,
} from './IntakePage.styled';

interface PhotoError {
  message: string;
  canRetry: boolean;
  fallbackPhoto?: boolean;
  needsState?: boolean;
  ufUnsupported?: boolean;
}

export default function IntakePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, updateSessionUser } = useAuth();
  const { success, error } = useAppSnackbar();
  const online = useOnline();
  const [mode, setMode] = useState<IntakeMode>(() =>
    resolveInitialMode(searchParams),
  );
  const [otherWaysOpen, setOtherWaysOpen] = useState(
    () => resolveInitialMode(searchParams) !== INTAKE_PAGE_CONFIG.modes.photo,
  );
  const [loading, setLoading] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<PhotoError | null>(null);
  const [nfLoading, setNfLoading] = useState(false);
  const [draftsLoading, setDraftsLoading] = useState(true);
  const [drafts, setDrafts] = useState<IntakeSummary[]>([]);
  const [draftToDiscard, setDraftToDiscard] = useState<IntakeSummary | null>(
    null,
  );
  const [discarding, setDiscarding] = useState(false);
  const [clearDraftsOpen, setClearDraftsOpen] = useState(false);
  const [clearingDrafts, setClearingDrafts] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useZodForm<TextParseForm>(
    textParseSchema,
    INTAKE_PAGE_CONFIG.defaultValues,
    {
      mode: INTAKE_PAGE_CONFIG.formMode,
    },
  );

  const text = watch('text');
  const { ref: textRef, ...textField } = register('text');
  const busy = loading || photoLoading || nfLoading;
  const isTextMode = mode === INTAKE_PAGE_CONFIG.modes.text;
  const isPhotoMode = mode === INTAKE_PAGE_CONFIG.modes.photo;
  const isManualMode = mode === INTAKE_PAGE_CONFIG.modes.manual;
  const startPhotoInQr = shouldStartInQr(searchParams);

  const loadDrafts = useCallback(async () => {
    setDraftsLoading(true);
    try {
      const data = await listIntakes({
        status: INTAKE_PAGE_CONFIG.draftsStatus,
        limit: INTAKE_PAGE_CONFIG.draftsLimit,
      });
      setDrafts(data.intakes);
    } catch (err) {
      error(errorMessage(err, INTAKE_PAGE_COPY.draftsLoadError));
    } finally {
      setDraftsLoading(false);
    }
  }, [error]);

  useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  useEffect(() => {
    const next = resolveInitialMode(searchParams);
    setMode(next);
    setOtherWaysOpen(next !== INTAKE_PAGE_CONFIG.modes.photo);
  }, [searchParams]);

  const ensureOnline = () => {
    if (online) return true;
    error(INTAKE_PAGE_COPY.offlineParse);
    return false;
  };

  const onSubmit = async (values: TextParseForm) => {
    if (!ensureOnline()) return;
    setLoading(true);
    try {
      const data = await parseIntakeText(buildIntakeParsePayload(values));
      navigate(INTAKE_PAGE_CONFIG.paths.preview(data.intake.id));
    } catch (err) {
      error(errorMessage(err, INTAKE_PAGE_COPY.parseError));
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoSubmit = async (file: File) => {
    if (!ensureOnline()) return;
    setPhotoError(null);
    setPhotoLoading(true);
    try {
      const compressed = await platform.camera.prepareImage(file, {
        maxEdge: INTAKE_PHOTO_CONFIG.compressMaxEdge,
        quality: INTAKE_PHOTO_CONFIG.compressQuality,
        maxBytes: INTAKE_PHOTO_CONFIG.compressMaxBytes,
      });
      const data = await withTimeout(
        parseIntakeImage(compressed),
        INTAKE_PHOTO_CONFIG.parseTimeoutMs,
      );
      const { intake } = data;
      if (!intake.id || intake.items.length === 0) {
        setPhotoError({
          message: INTAKE_PAGE_COPY.photoEmptyError,
          canRetry: true,
        });
        return;
      }
      navigate(INTAKE_PAGE_CONFIG.paths.preview(intake.id));
    } catch (err) {
      const resolved = resolveOcrError(err);
      setPhotoError({
        message: resolved.message,
        canRetry: resolved.canRetry,
      });
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleModeChange = (next: IntakeMode) => {
    setPhotoError(null);
    setMode(next);
    setOtherWaysOpen(next !== INTAKE_PAGE_CONFIG.modes.photo);
  };

  const handleUseTextFromPhoto = () => {
    setPhotoError(null);
    setMode(INTAKE_PAGE_CONFIG.modes.text);
    setOtherWaysOpen(true);
  };

  const handleSaveDefaultState = async (code: string) => {
    const { user: nextUser } = await updateMe({ defaultState: code });
    updateSessionUser(nextUser);
    return nextUser;
  };

  const handleNfValidated = async (payload: NfQrPayload) => {
    if (!ensureOnline()) {
      throw new Error('offline');
    }
    setPhotoError(null);
    setNfLoading(true);
    try {
      const data = await parseIntakeNfQr({
        qrContent: payload.qrContent || undefined,
        accessKey: payload.accessKey,
        // Preferência default_state preenche quando o QR não traz UF clara (F2-5.4).
        stateCode: payload.stateCode || user?.defaultState || undefined,
      });
      const { intake } = data;
      if (!intake.id || intake.items.length === 0) {
        setPhotoError({
          message: INTAKE_PAGE_COPY.nfEmptyError,
          canRetry: true,
          fallbackPhoto: true,
          needsState: false,
        });
        throw new Error('empty');
      }
      navigate(INTAKE_PAGE_CONFIG.paths.preview(intake.id));
    } catch (err) {
      if (err instanceof Error && err.message === 'empty') throw err;
      if (err instanceof Error && err.message === 'offline') throw err;
      const resolved = resolveNfError(err);
      setPhotoError({
        message: resolved.message,
        canRetry: resolved.canRetryQr,
        fallbackPhoto: resolved.fallbackPhoto,
        needsState: Boolean(resolved.needsState),
        ufUnsupported: resolved.kind === 'uf_unsupported',
      });
      throw err;
    } finally {
      setNfLoading(false);
    }
  };

  const handleContinueDraft = (draft: IntakeSummary) => {
    navigate(INTAKE_PAGE_CONFIG.paths.preview(draft.id));
  };

  const handleDiscardConfirm = async () => {
    if (!draftToDiscard) return;
    setDiscarding(true);
    try {
      await cancelIntake(draftToDiscard.id);
      setDrafts((prev) => prev.filter((row) => row.id !== draftToDiscard.id));
      setDraftToDiscard(null);
      success(INTAKE_PAGE_COPY.draftDiscarded);
    } catch (err) {
      error(errorMessage(err, INTAKE_PAGE_COPY.draftDiscardError));
    } finally {
      setDiscarding(false);
    }
  };

  const handleClearDraftsConfirm = async () => {
    setClearingDrafts(true);
    try {
      await clearIntakeDrafts();
      setDrafts([]);
      setClearDraftsOpen(false);
      success(INTAKE_PAGE_COPY.clearDraftsSuccess);
    } catch (err) {
      error(errorMessage(err, INTAKE_PAGE_COPY.clearDraftsError));
    } finally {
      setClearingDrafts(false);
    }
  };

  return (
    <Stack
      spacing={intakeFormStackSpacing}
      component={isTextMode ? 'form' : 'div'}
      onSubmit={isTextMode ? handleSubmit(onSubmit) : undefined}
      noValidate={isTextMode || undefined}
    >
      <Box>
        <Typography variant="h5">{INTAKE_PAGE_COPY.title}</Typography>
        <Typography variant="body2" sx={pageHeaderSubtitleSx}>
          {INTAKE_PAGE_COPY.subtitle}
        </Typography>
      </Box>

      {!online ? (
        <Alert severity="warning">{INTAKE_PAGE_COPY.offlineParse}</Alert>
      ) : null}

      {isPhotoMode && online ? (
        <IntakePhotoPanel
          loading={photoLoading || nfLoading}
          disabled={busy}
          startInQr={startPhotoInQr}
          defaultState={user?.defaultState || ''}
          onSaveDefaultState={handleSaveDefaultState}
          errorMessage={photoError?.message || null}
          sefazFallback={Boolean(photoError?.fallbackPhoto)}
          ufUnsupported={Boolean(photoError?.ufUnsupported)}
          needsState={Boolean(photoError?.needsState)}
          canRetry={photoError?.canRetry !== false}
          onClearError={() => setPhotoError(null)}
          onUseText={handleUseTextFromPhoto}
          onNfValidated={handleNfValidated}
          onInvalid={(message) => error(message)}
          onSubmit={handlePhotoSubmit}
        />
      ) : null}

      {isPhotoMode && !online ? (
        <Button variant="contained" disabled sx={{ minHeight: 48 }}>
          Ler QR da nota
        </Button>
      ) : null}

      {!otherWaysOpen && isPhotoMode ? (
        <Box>
          <Button
            variant="text"
            onClick={() => {
              setOtherWaysOpen(true);
              setMode(INTAKE_PAGE_CONFIG.modes.text);
            }}
          >
            {INTAKE_PAGE_COPY.otherWays}
          </Button>
          <Typography variant="body2" color="text.secondary">
            {INTAKE_PAGE_COPY.otherWaysHint}
          </Typography>
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {isPhotoMode ? null : (
            <Button
              variant="text"
              onClick={() => handleModeChange(INTAKE_PAGE_CONFIG.modes.photo)}
            >
              {INTAKE_PAGE_COPY.backToReceipt}
            </Button>
          )}
          <IntakeModeTabs
            value={mode}
            onChange={handleModeChange}
            disabled={busy}
          />
        </Stack>
      )}

      {isTextMode && (
        <Stack spacing={textModeStackSpacing}>
          <Typography variant="body2" color="text.secondary" sx={voiceHintSx}>
            {INTAKE_PAGE_COPY.textHint}
          </Typography>
          <SpeechTextField
            label={INTAKE_PAGE_COPY.textLabel}
            placeholder={INTAKE_PAGE_COPY.textPlaceholder}
            fullWidth
            multiline
            minRows={1}
            maxRows={6}
            error={Boolean(errors.text)}
            helperText={errors.text?.message}
            value={text ?? ''}
            inputRef={textRef}
            speechDisabled={busy || !online}
            showSubmit
            submitType="submit"
            submitLoading={loading}
            submitDisabled={
              String(text || '').trim().length < 3 || busy || !online
            }
            submitAriaLabel={INTAKE_PAGE_COPY.submitAria}
            slotProps={{ inputLabel: { shrink: true } }}
            {...textField}
            onChange={(next: string) =>
              setValue('text', next, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
        </Stack>
      )}

      {isManualMode && (
        <ManualProductStage
          disabled={busy || !online}
          onSaved={() => navigate(INTAKE_PAGE_CONFIG.paths.products)}
        />
      )}

      {!draftsLoading && drafts.length > 0 && (
        <Stack spacing={draftsSectionSpacing}>
          <Box sx={draftsHeaderRowSx}>
            <Box sx={draftsHeaderTitleRowSx}>
              <DraftsOutlinedIcon sx={draftsHeaderIconSx} aria-hidden />
              <Typography variant="h6" sx={draftsHeaderTitleSx}>
                {INTAKE_PAGE_COPY.draftsTitle}
              </Typography>
            </Box>
            <LoadingButton
              type="button"
              variant="text"
              color="error"
              size="small"
              disabled={clearingDrafts || busy}
              onClick={() => setClearDraftsOpen(true)}
            >
              {INTAKE_PAGE_COPY.clearDrafts}
            </LoadingButton>
          </Box>
          <Stack spacing={1}>
            {drafts.map((draft) => {
              const updatedLabel = formatIntakeDraftUpdatedAt(draft.updatedAt);
              return (
                <Box
                  key={draft.id}
                  onClick={() => handleContinueDraft(draft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleContinueDraft(draft);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  sx={draftItemSx}
                  aria-label={INTAKE_PAGE_COPY.draftContinueAria}
                >
                  <Box sx={draftItemBodySx}>
                    <Typography fontWeight={700} noWrap>
                      {formatIntakeDraftTitle(draft)}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={draftItemMetaSx}
                    >
                      {INTAKE_PAGE_COPY.draftItems(draft.itemCount)}
                      {updatedLabel ? ` · ${updatedLabel}` : ''}
                    </Typography>
                  </Box>
                  <IconButton
                    size="small"
                    aria-label={INTAKE_PAGE_COPY.draftDiscardAria}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDraftToDiscard(draft);
                    }}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Box>
              );
            })}
          </Stack>
        </Stack>
      )}

      {!isManualMode && (
        <Typography variant="body2" color="text.secondary" textAlign="center">
          {INTAKE_PAGE_COPY.stockOutPrompt}{' '}
          <Link
            component={RouterLink}
            to={INTAKE_PAGE_CONFIG.paths.stockOut}
            fontWeight={700}
          >
            {INTAKE_PAGE_COPY.stockOutLink}
          </Link>
        </Typography>
      )}

      <ConfirmDialog
        open={Boolean(draftToDiscard)}
        onClose={() => {
          if (discarding) return;
          setDraftToDiscard(null);
        }}
        title={INTAKE_PAGE_COPY.draftDiscardTitle}
        description={INTAKE_PAGE_COPY.draftDiscardDescription}
        onConfirm={handleDiscardConfirm}
        confirmLoading={discarding}
        confirmLabel={INTAKE_PAGE_COPY.draftDiscardConfirm}
        cancelLabel={INTAKE_PAGE_COPY.draftDiscardCancel}
      />

      <ConfirmDialog
        open={clearDraftsOpen}
        onClose={() => {
          if (clearingDrafts) return;
          setClearDraftsOpen(false);
        }}
        title={INTAKE_PAGE_COPY.clearDraftsTitle}
        description={INTAKE_PAGE_COPY.clearDraftsDescription}
        onConfirm={handleClearDraftsConfirm}
        confirmLoading={clearingDrafts}
        confirmLabel={INTAKE_PAGE_COPY.clearDraftsConfirm}
        cancelLabel={INTAKE_PAGE_COPY.clearDraftsCancel}
      />
    </Stack>
  );
}
