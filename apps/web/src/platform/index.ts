import { createWebCamera } from './camera';
import { createWebPush } from './push';
import { createWebShare } from './share';
import { createWebSocialAuth } from './social-auth';
import type { Platform } from './types';
import { replaceStorage, storage } from './storage';
import { createWebVoice } from './voice';

export type { Platform };

/** Único ponto que escolhe a implementação de cada recurso. */
export const platform: Platform = {
  isNative: import.meta.env.MODE === 'android',
  storage,
  camera: createWebCamera(),
  voice: createWebVoice(),
  push: createWebPush(),
  socialAuth: createWebSocialAuth(import.meta.env),
  share: createWebShare(),
};

/** Prepara os recursos antes da primeira renderização. */
export async function startPlatform(): Promise<void> {
  if (import.meta.env.MODE === 'android') {
    const { createNativePlatform } = await import('./native');
    const native = await createNativePlatform();
    replaceStorage(native.storage);
    Object.assign(platform, native, { storage });
    return;
  }
  await platform.storage.load();
}

export { CameraError } from './camera';
export type { DevicePush, PushAvailability } from './push';
export { MissingCredentialError, type SocialCredential } from './social-auth';
export type { VoiceError, VoiceSession } from './voice';
