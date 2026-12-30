import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import type { SocialCredential } from '../../../../platform';
import { socialAuthIconOnly } from '../../../../shared/lib/socialAuthPresentation';
import { useShellMode } from '../../../../shared/lib/useShellMode';
import GoogleSignInButton, {
  isGoogleAuthConfigured,
} from '../GoogleSignInButton/GoogleSignInButton';
import AppleSignInButton from '../AppleSignInButton/AppleSignInButton';
import { SOCIAL_AUTH_BUTTONS_CONFIG } from './socialAuthButtonsConfig';
import { SOCIAL_AUTH_BUTTONS_COPY } from './socialAuthButtonsCopy';

export function hasSocialAuthConfigured() {
  return isGoogleAuthConfigured();
}

export interface SocialAuthButtonsProps {
  onGoogle: (idToken: string) => Promise<void>;
  onApple: (payload: SocialCredential) => Promise<void>;
  onError: (message: string) => void;
  disabled?: boolean;
}

/** Bloco social para Login/Cadastro. O botão Apple aparece mesmo sem Client ID. */
export default function SocialAuthButtons({
  onGoogle,
  onApple,
  onError,
  disabled = false,
}: SocialAuthButtonsProps) {
  const iconOnly = socialAuthIconOnly(useShellMode());

  return (
    <Stack spacing={SOCIAL_AUTH_BUTTONS_CONFIG.stackSpacing}>
      <Stack
        direction={iconOnly ? 'row' : 'column'}
        spacing={iconOnly ? 2 : SOCIAL_AUTH_BUTTONS_CONFIG.stackSpacing}
        justifyContent={iconOnly ? 'center' : undefined}
        alignItems={iconOnly ? 'center' : 'stretch'}
      >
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
      </Stack>
      <Divider>
        <Typography variant="caption" color="text.secondary" fontWeight={700}>
          {SOCIAL_AUTH_BUTTONS_COPY.divider}
        </Typography>
      </Divider>
    </Stack>
  );
}
