import { createWebCamera, type CameraService } from './camera';
import { createWebPush, type PushService } from './push';
import { createWebShare, type ShareService } from './share';
import { createWebSocialAuth, type SocialAuthService } from './social-auth';
import { storage, type KeyValueStorage } from './storage';
import { createWebVoice, type VoiceService } from './voice';

export interface Platform {
  isNative: boolean;
  storage: KeyValueStorage;
  camera: CameraService;
  voice: VoiceService;
  push: PushService;
  socialAuth: SocialAuthService;
  share: ShareService;
}

/** Único ponto que escolhe a implementação de cada recurso. */
export const platform: Platform = {
  isNative: false,
  storage,
  camera: createWebCamera(),
  voice: createWebVoice(),
  push: createWebPush(),
  socialAuth: createWebSocialAuth(import.meta.env),
  share: createWebShare(),
};

export { CameraError } from './camera';
export type { PushAvailability } from './push';
export { MissingCredentialError, type SocialCredential } from './social-auth';
export type { VoiceError, VoiceSession } from './voice';
