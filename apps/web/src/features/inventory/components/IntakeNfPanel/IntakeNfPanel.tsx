import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { CameraError, platform } from '../../../../platform';
import LoadingButton from '../../../../shared/ui/common/LoadingButton/LoadingButton';
import { parseNfQrPayload, type NfQrPayload } from '../../lib/nfQrPayload';
import { INTAKE_NF_COPY, nfPayloadErrorMessage } from './intakeNfConfig';
import {
  nfPanelStackSpacing,
  nfScannerHintSx,
  nfScannerVideoSx,
  nfScannerWrapSx,
  nfOverlaySx,
} from './IntakeNfPanel.styled';

type QrScan = Awaited<ReturnType<typeof platform.camera.scanQr>>;

const VIDEO_MISSING = 'video_missing';

export interface IntakeNfPanelProps {
  disabled?: boolean;
  loading?: boolean;
  errorMessage?: string | null;
  onValidated?: (payload: NfQrPayload) => void | Promise<void>;
  onCancel?: () => void;
  onUsePhoto?: () => void;
}

function waitForVideoElement(
  ref: RefObject<HTMLVideoElement>,
  { attempts = 20 } = {},
) {
  return new Promise<HTMLVideoElement>((resolve, reject) => {
    let left = attempts;
    const tick = () => {
      if (ref.current) {
        resolve(ref.current);
        return;
      }
      left -= 1;
      if (left <= 0) {
        reject(new Error(VIDEO_MISSING));
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}

/**
 * Scanner de QR da NF-e: abre a câmera direto e devolve o payload validado.
 */
export default function IntakeNfPanel({
  disabled = false,
  loading = false,
  errorMessage = null,
  onValidated,
  onCancel,
  onUsePhoto,
}: IntakeNfPanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<QrScan | null>(null);
  const onValidatedRef = useRef(onValidated);
  const handledRef = useRef(false);
  const sessionRef = useRef(0);

  /** live = câmera ativa / abrindo; error = falhou (mostra retry) */
  const [phase, setPhase] = useState<'live' | 'error'>('live');
  const [scanMessage, setScanMessage] = useState('');
  const [startToken, setStartToken] = useState(0);

  useEffect(() => {
    onValidatedRef.current = onValidated;
  }, [onValidated]);

  const stopTracksOnly = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore
    }
    controlsRef.current = null;
  }, []);

  const restartScanner = useCallback(() => {
    handledRef.current = false;
    setScanMessage('');
    setPhase('live');
    setStartToken((value) => value + 1);
  }, []);

  const handleDecoded = useCallback(
    async (text: string) => {
      if (handledRef.current || loading) return;
      const result = parseNfQrPayload(text);
      if (!result.ok) {
        setScanMessage(nfPayloadErrorMessage(result.reason));
        setPhase('error');
        stopTracksOnly();
        return;
      }
      handledRef.current = true;
      setScanMessage('');
      stopTracksOnly();
      setPhase('live');
      try {
        await onValidatedRef.current?.(result);
      } catch {
        handledRef.current = false;
        setPhase('error');
      }
    },
    [loading, stopTracksOnly],
  );

  useEffect(() => {
    if (loading || phase !== 'live') return undefined;

    const session = sessionRef.current + 1;
    sessionRef.current = session;
    let cancelled = false;

    (async () => {
      try {
        const video = await waitForVideoElement(videoRef);
        if (cancelled || session !== sessionRef.current) return;

        const controls = await platform.camera.scanQr(
          video,
          (text) => {
            if (
              cancelled ||
              session !== sessionRef.current ||
              handledRef.current
            ) {
              return;
            }
            // A plataforma já liberou a câmera antes de entregar o código.
            controlsRef.current = null;
            void handleDecoded(text);
          },
          () => {
            if (!cancelled && session === sessionRef.current) {
              setPhase('error');
            }
          },
        );

        if (cancelled || session !== sessionRef.current) {
          try {
            controls.stop();
          } catch {
            // ignore
          }
          return;
        }
        controlsRef.current = controls;
      } catch (err) {
        if (cancelled || session !== sessionRef.current) return;
        // Remontagens costumam abortar a primeira abertura da câmera; tenta de novo em seguida.
        const retryable =
          err instanceof CameraError
            ? err.retryable
            : err instanceof Error && err.message === VIDEO_MISSING;
        if (retryable) {
          window.setTimeout(() => {
            if (!cancelled && session === sessionRef.current) {
              setStartToken((value) => value + 1);
            }
          }, 150);
          return;
        }
        setPhase('error');
        setScanMessage(INTAKE_NF_COPY.cameraDenied);
      }
    })();

    return () => {
      cancelled = true;
      stopTracksOnly();
    };
  }, [phase, loading, startToken, handleDecoded, stopTracksOnly]);

  useEffect(() => () => stopTracksOnly(), [stopTracksOnly]);

  const showCamera = phase === 'live' || loading;

  return (
    <Stack spacing={nfPanelStackSpacing}>
      <Box sx={{ position: 'relative' }}>
        {showCamera ? (
          <Box sx={nfScannerWrapSx}>
            <Box
              component="video"
              ref={videoRef}
              muted
              playsInline
              autoPlay
              sx={nfScannerVideoSx}
            />
            <Typography variant="body2" sx={nfScannerHintSx}>
              {loading ? INTAKE_NF_COPY.reading : INTAKE_NF_COPY.scanning}
            </Typography>
            {loading ? (
              <Box sx={nfOverlaySx} role="status" aria-live="polite">
                <CircularProgress size={36} color="inherit" />
                <Typography fontWeight={700}>
                  {INTAKE_NF_COPY.reading}
                </Typography>
              </Box>
            ) : null}
          </Box>
        ) : null}

        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          sx={{ mt: showCamera ? 1.5 : 0 }}
        >
          {phase === 'live' && !loading ? (
            <LoadingButton
              type="button"
              variant="outlined"
              color="inherit"
              onClick={() => {
                stopTracksOnly();
                onCancel?.();
              }}
            >
              {INTAKE_NF_COPY.stopScan}
            </LoadingButton>
          ) : null}
          {phase === 'error' && !loading ? (
            <>
              <LoadingButton
                type="button"
                variant="contained"
                disabled={disabled}
                onClick={restartScanner}
              >
                {INTAKE_NF_COPY.scanAgain}
              </LoadingButton>
              {onCancel ? (
                <LoadingButton
                  type="button"
                  variant="text"
                  disabled={disabled}
                  onClick={onCancel}
                >
                  {INTAKE_NF_COPY.backToPhoto}
                </LoadingButton>
              ) : null}
              {onUsePhoto ? (
                <LoadingButton
                  type="button"
                  variant="outlined"
                  disabled={disabled}
                  onClick={onUsePhoto}
                >
                  {INTAKE_NF_COPY.usePhoto}
                </LoadingButton>
              ) : null}
            </>
          ) : null}
        </Stack>
      </Box>

      {scanMessage || errorMessage ? (
        <Alert
          severity="warning"
          onClose={scanMessage ? () => setScanMessage('') : undefined}
          action={
            onUsePhoto ? (
              <LoadingButton color="inherit" size="small" onClick={onUsePhoto}>
                {INTAKE_NF_COPY.usePhoto}
              </LoadingButton>
            ) : undefined
          }
        >
          {scanMessage || errorMessage}
        </Alert>
      ) : null}
    </Stack>
  );
}
