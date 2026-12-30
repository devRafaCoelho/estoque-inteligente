import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MissingCredentialError,
  platform,
  type SocialCredential,
} from '../../../../platform';
import { socialAuthIconOnly } from '../../../../shared/lib/socialAuthPresentation';
import { useShellMode } from '../../../../shared/lib/useShellMode';
import { GOOGLE_SIGN_IN_BUTTON_CONFIG } from './googleSignInButtonConfig';
import { GOOGLE_SIGN_IN_BUTTON_COPY } from './googleSignInButtonCopy';
import {
  googleGlyphSx,
  googleSignInButtonSx,
  googleSignInHiddenHostSx,
  googleSignInIconOnlySx,
  googleSignInWrapperSx,
} from './GoogleSignInButton.styled';

export function isGoogleAuthConfigured() {
  return Boolean(platform.socialAuth.google);
}

function reportFailure(
  onError: ((message: string) => void) | undefined,
  err: unknown,
) {
  if (err instanceof MissingCredentialError) {
    onError?.(GOOGLE_SIGN_IN_BUTTON_COPY.noCredential);
    return;
  }
  onError?.(
    (err instanceof Error && err.message) ||
      GOOGLE_SIGN_IN_BUTTON_COPY.loginFailed,
  );
}

function GoogleGlyph() {
  return (
    <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={googleGlyphSx}>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </Box>
  );
}

export interface GoogleSignInButtonProps {
  onSuccess: (idToken: string) => void | Promise<void>;
  onError?: (message: string) => void;
  disabled?: boolean;
}

/**
 * No modo `widget`, o botão oficial do Google fica por cima (quase invisível)
 * para receber o clique real. No modo `prompt`, o próprio botão inicia o login.
 */
export default function GoogleSignInButton({
  onSuccess,
  onError,
  disabled = false,
}: GoogleSignInButtonProps) {
  const google = platform.socialAuth.google;
  const isWidget = google?.mode === 'widget';
  const iconOnly = socialAuthIconOnly(useShellMode());
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const mountingRef = useRef<Promise<void>>(Promise.resolve());
  const handlersRef = useRef({ onSuccess, onError });
  handlersRef.current = { onSuccess, onError };

  const complete = useCallback(
    async (getCredential: () => Promise<SocialCredential | null>) => {
      setBusy(true);
      try {
        const credential = await getCredential();
        if (credential) await handlersRef.current.onSuccess(credential.idToken);
      } catch (err) {
        reportFailure(handlersRef.current.onError, err);
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    const container = hostRef.current;
    if (google?.mode !== 'widget' || !container) return undefined;

    let cancelled = false;
    let unmount: (() => void) | undefined;

    // Em fila, para a limpeza de uma montagem cancelada não apagar a seguinte.
    mountingRef.current = mountingRef.current.then(async () => {
      if (cancelled) return;
      try {
        const cleanup = await google.mount(container, {
          onCredential: (credential) => {
            void complete(async () => credential);
          },
          onMissing: () => {
            handlersRef.current.onError?.(
              GOOGLE_SIGN_IN_BUTTON_COPY.noCredential,
            );
          },
        });
        if (cancelled) {
          cleanup();
          return;
        }
        unmount = cleanup;
        setReady(true);
      } catch {
        if (!cancelled) {
          handlersRef.current.onError?.(
            GOOGLE_SIGN_IN_BUTTON_COPY.connectFailed,
          );
        }
      }
    });

    return () => {
      cancelled = true;
      unmount?.();
      setReady(false);
    };
  }, [google, complete]);

  if (!google) return null;

  const handlePrompt = () => {
    if (disabled || busy) return;
    void complete(() => google.signIn());
  };

  return (
    <Box sx={googleSignInWrapperSx(disabled || busy, iconOnly)}>
      <Button
        fullWidth={!iconOnly}
        size="large"
        variant="outlined"
        aria-label={GOOGLE_SIGN_IN_BUTTON_COPY.buttonLabel}
        tabIndex={isWidget ? -1 : undefined}
        onClick={isWidget ? undefined : handlePrompt}
        disabled={disabled || busy || (isWidget && !ready)}
        startIcon={
          iconOnly ? undefined : busy ? (
            <CircularProgress
              size={GOOGLE_SIGN_IN_BUTTON_CONFIG.progressSize}
              color="inherit"
            />
          ) : (
            <GoogleGlyph />
          )
        }
        sx={
          iconOnly
            ? { ...googleSignInButtonSx, ...googleSignInIconOnlySx }
            : googleSignInButtonSx
        }
      >
        {iconOnly ? (
          busy ? (
            <CircularProgress
              size={GOOGLE_SIGN_IN_BUTTON_CONFIG.progressSize}
              color="inherit"
            />
          ) : (
            <GoogleGlyph />
          )
        ) : (
          GOOGLE_SIGN_IN_BUTTON_COPY.buttonLabel
        )}
      </Button>
      {isWidget && (
        <Box
          ref={hostRef}
          sx={{
            ...googleSignInHiddenHostSx,
            pointerEvents: disabled || busy || !ready ? 'none' : 'auto',
          }}
          aria-hidden
        />
      )}
    </Box>
  );
}
