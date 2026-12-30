import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import type { SocialCredential } from '../../../../platform';
import GoogleSignInButton, {
  isGoogleAuthConfigured,
} from '../GoogleSignInButton/GoogleSignInButton';
import AppleSignInButton, {
  isAppleAuthConfigured,
} from '../AppleSignInButton/AppleSignInButton';
import { SOCIAL_AUTH_BUTTONS_CONFIG } from './socialAuthButtonsConfig';
import { SOCIAL_AUTH_BUTTONS_COPY } from './socialAuthButtonsCopy';

export function hasSocialAuthConfigured() {
  return isGoogleAuthConfigured() || isAppleAuthConfigured();
}

export interface SocialAuthButtonsProps {
  onGoogle: (idToken: string) => Promise<void>;
  onApple: (payload: SocialCredential) => Promise<void>;
  onError: (message: string) => void;
  disabled?: boolean;
}

/** Bloco social para Login/Cadastro. */
export default function SocialAuthButtons({
  onGoogle,
  onApple,
  onError,
  disabled = false,
}: SocialAuthButtonsProps) {
  if (!hasSocialAuthConfigured()) return null;

  return (
    <Stack spacing={SOCIAL_AUTH_BUTTONS_CONFIG.stackSpacing}>
      <GoogleSignInButton
        onSuccess={onGoogle}
        onError={onError}
        disabled={disabled}
      />
      <AppleSignInButton
        onSuccess={onApple}
        onError={onError}
        disabled={disabled}
      />
      <Divider>
        <Typography variant="caption" color="text.secondary" fontWeight={700}>
          {SOCIAL_AUTH_BUTTONS_COPY.divider}
        </Typography>
      </Divider>
    </Stack>
  );
}
