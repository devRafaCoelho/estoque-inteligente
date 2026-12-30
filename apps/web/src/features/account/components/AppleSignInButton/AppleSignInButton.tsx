import { useCallback, useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import AppleIcon from '@mui/icons-material/Apple';
import {
  MissingCredentialError,
  platform,
  type SocialCredential,
} from '../../../../platform';
import { socialAuthIconOnly } from '../../../../shared/lib/socialAuthPresentation';
import { useShellMode } from '../../../../shared/lib/useShellMode';
import { APPLE_SIGN_IN_BUTTON_CONFIG } from './appleSignInButtonConfig';
import { APPLE_SIGN_IN_BUTTON_COPY } from './appleSignInButtonCopy';
import {
  appleSignInButtonSx,
  appleSignInIconOnlySx,
} from './AppleSignInButton.styled';

export function isAppleAuthConfigured() {
  return Boolean(platform.socialAuth.apple);
}

export interface AppleSignInButtonProps {
  onSuccess: (payload: SocialCredential) => void | Promise<void>;
  onError?: (message: string) => void;
  disabled?: boolean;
  label?: string;
}

export default function AppleSignInButton({
  onSuccess,
  onError,
  disabled = false,
  label = APPLE_SIGN_IN_BUTTON_COPY.defaultLabel,
}: AppleSignInButtonProps) {
  const configured = isAppleAuthConfigured();
  const iconOnly = socialAuthIconOnly(useShellMode());
  const [ready, setReady] = useState(!configured);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const apple = platform.socialAuth.apple;
    if (!apple) {
      setReady(true);
      return undefined;
    }
    let cancelled = false;
    apple
      .prepare()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        onError?.(
          err instanceof Error && err.message
            ? APPLE_SIGN_IN_BUTTON_COPY.scriptLoadFailed
            : APPLE_SIGN_IN_BUTTON_COPY.unavailable,
        );
      });
    return () => {
      cancelled = true;
    };
  }, [onError]);

  const handleClick = useCallback(async () => {
    if (!configured) {
      onError?.(APPLE_SIGN_IN_BUTTON_COPY.notConfigured);
      return;
    }
    const apple = platform.socialAuth.apple;
    if (!apple || !ready || loading) return;
    setLoading(true);
    try {
      const credential = await apple.signIn();
      if (credential) await onSuccess(credential);
    } catch (err) {
      if (err instanceof MissingCredentialError) {
        onError?.(APPLE_SIGN_IN_BUTTON_COPY.noIdToken);
        return;
      }
      onError?.(
        (err instanceof Error && err.message) ||
          APPLE_SIGN_IN_BUTTON_COPY.loginFailed,
      );
    } finally {
      setLoading(false);
    }
  }, [configured, ready, loading, onSuccess, onError]);

  return (
    <Button
      fullWidth={!iconOnly}
      size="large"
      variant="outlined"
      aria-label={label}
      onClick={handleClick}
      disabled={disabled || !ready || loading}
      startIcon={
        iconOnly ? undefined : loading ? (
          <CircularProgress
            size={APPLE_SIGN_IN_BUTTON_CONFIG.progressSize}
            color="inherit"
          />
        ) : (
          <AppleIcon />
        )
      }
      sx={
        iconOnly
          ? { ...appleSignInButtonSx, ...appleSignInIconOnlySx }
          : appleSignInButtonSx
      }
    >
      {iconOnly ? (
        loading ? (
          <CircularProgress
            size={APPLE_SIGN_IN_BUTTON_CONFIG.progressSize}
            color="inherit"
          />
        ) : (
          <AppleIcon />
        )
      ) : (
        label
      )}
    </Button>
  );
}
