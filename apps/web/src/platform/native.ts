import { App } from '@capacitor/app';
import {
  CapacitorBarcodeScanner,
  CapacitorBarcodeScannerAndroidScanningLibrary,
  CapacitorBarcodeScannerScanOrientation,
  CapacitorBarcodeScannerTypeHint,
} from '@capacitor/barcode-scanner';
import { Browser } from '@capacitor/browser';
import {
  Camera,
  CameraDirection,
  EncodingType,
  MediaTypeSelection,
} from '@capacitor/camera';
import { Clipboard } from '@capacitor/clipboard';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { PushNotifications } from '@capacitor/push-notifications';
import { Share } from '@capacitor/share';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { SocialLogin } from '@capgo/capacitor-social-login';
import type { Platform } from './types';
import { createNativeCamera } from './camera/native';
import { ignore } from './native-errors';
import { closeTopDialog, handleBackButton } from './native-shell';
import {
  createNativePush,
  notificationPath,
  type PushDriver,
} from './push/native';
import { createNativeShare } from './share/native';
import { createNativeSocialAuth } from './social-auth/native';
import { createNativeStorage } from './storage/native';
import { createNativeVoice } from './voice/native';

const DeviceSupport = registerPlugin<{
  status(): Promise<{ firebase: boolean }>;
  clearCapturedImages(): Promise<void>;
}>('DeviceSupport');

const PHOTO = {
  quality: 85,
  targetWidth: 2000,
  targetHeight: 2000,
  correctOrientation: true,
};

const pushDriver: PushDriver = {
  requestPermission: async () =>
    (await PushNotifications.requestPermissions()).receive,
  async register() {
    await PushNotifications.createChannel({
      id: 'alerts',
      name: 'Alertas de estoque',
      importance: 4,
    });
    const handles: PluginListenerHandle[] = [];
    try {
      return await new Promise<string>((resolve, reject) => {
        void (async () => {
          handles.push(
            await PushNotifications.addListener('registration', ({ value }) =>
              resolve(value),
            ),
            await PushNotifications.addListener('registrationError', (e) =>
              reject(new Error(e.error)),
            ),
          );
          await PushNotifications.register();
        })().catch(reject);
      });
    } finally {
      for (const handle of handles) handle.remove().catch(ignore);
    }
  },
  unregister: () => PushNotifications.unregister(),
};

/** Monta as implementações nativas. Carregado só no build Android. */
export async function createNativePlatform(): Promise<Platform> {
  const env = import.meta.env;
  const storage = createNativeStorage(Preferences);
  await storage.load();
  const [{ firebase }, voice] = await Promise.all([
    DeviceSupport.status().catch(() => ({ firebase: false })),
    createNativeVoice(SpeechRecognition),
  ]);

  handleBackButton({
    onBack: (handler) =>
      void App.addListener('backButton', (e) => handler(e.canGoBack)),
    minimize: () => void App.minimizeApp().catch(ignore),
    goBack: () => window.history.back(),
    closeDialog: () => closeTopDialog(),
  });

  if (firebase) {
    void PushNotifications.addListener(
      'pushNotificationActionPerformed',
      ({ notification }) =>
        window.location.assign(notificationPath(notification.data)),
    );
  }

  return {
    isNative: true,
    storage,
    voice,
    push: createNativePush(pushDriver, storage, firebase),
    camera: createNativeCamera({
      async pick(source) {
        if (source === 'camera') {
          const photo = await Camera.takePhoto({
            ...PHOTO,
            encodingType: EncodingType.JPEG,
            cameraDirection: CameraDirection.Rear,
            saveToGallery: false,
          });
          return photo.webPath;
        }
        const { results } = await Camera.chooseFromGallery({
          ...PHOTO,
          mediaType: MediaTypeSelection.Photo,
          allowMultipleSelection: false,
        });
        return results[0]?.webPath;
      },
      async read(path) {
        const response = await fetch(path);
        if (!response.ok) throw new Error('Falha ao ler a imagem');
        return response.blob();
      },
      clearTemporary: () => DeviceSupport.clearCapturedImages(),
      async scan() {
        const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
          hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
          scanInstructions: 'Aponte para o QR da nota',
          scanOrientation: CapacitorBarcodeScannerScanOrientation.PORTRAIT,
          cancelButtonAccessibilityLabel: 'Cancelar leitura',
          torchButtonOnAccessibilityLabel: 'Ligar lanterna',
          torchButtonOffAccessibilityLabel: 'Desligar lanterna',
          android: {
            scanningLibrary:
              CapacitorBarcodeScannerAndroidScanningLibrary.ZXING,
          },
        });
        return ScanResult;
      },
    }),
    socialAuth: createNativeSocialAuth(env.VITE_GOOGLE_CLIENT_ID, {
      initialize: (webClientId) =>
        SocialLogin.initialize({
          google: { webClientId, skipAuthOnlyAuthorizationAfterSignIn: true },
        }),
      async login() {
        const { result } = await SocialLogin.login({
          provider: 'google',
          options: {},
        });
        return result.responseType === 'online'
          ? { idToken: result.idToken, name: result.profile.name }
          : { idToken: null, name: null };
      },
      logout: () => SocialLogin.logout({ provider: 'google' }),
    }),
    share: createNativeShare(env.VITE_PUBLIC_WEB_URL ?? '', {
      copy: (string) => Clipboard.write({ string }),
      share: (content) => Share.share(content),
      async open(url) {
        // Fora da origem do app, o Capacitor entrega o link ao sistema.
        if (new URL(url).hostname === 'wa.me') window.location.assign(url);
        else await Browser.open({ url });
      },
    }),
  };
}
