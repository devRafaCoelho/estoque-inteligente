import type { CameraService } from './camera';
import type { PushService } from './push';
import type { ShareService } from './share';
import type { SocialAuthService } from './social-auth';
import type { KeyValueStorage } from './storage';
import type { VoiceService } from './voice';

export interface Platform {
  isNative: boolean;
  storage: KeyValueStorage;
  camera: CameraService;
  voice: VoiceService;
  push: PushService;
  socialAuth: SocialAuthService;
  share: ShareService;
}
