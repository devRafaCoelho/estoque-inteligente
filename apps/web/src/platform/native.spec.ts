import { describe, expect, it, vi } from 'vitest';
import config from '../../capacitor.config';
import { CameraError } from './camera';
import { createNativeCamera, type CameraDriver } from './camera/native';
import { handleBackButton } from './native-shell';
import {
  createNativePush,
  notificationPath,
  type PushDriver,
} from './push/native';
import { createNativeShare } from './share/native';
import { MissingCredentialError } from './social-auth';
import {
  createNativeGoogle,
  createNativeSocialAuth,
  type GoogleDriver,
} from './social-auth/native';
import { createMemoryStorage } from './storage';
import { createNativeStorage } from './storage/native';
import {
  createNativeVoice,
  toVoiceError,
  type SpeechDriver,
} from './voice/native';

const fail = (code: string, message = 'x') =>
  Promise.reject(Object.assign(new Error(message), { code }));
const video = {} as HTMLVideoElement;

describe('native shell', () => {
  it('loads a local bundle [CA-01]', () => {
    expect(config.webDir).toBe('dist-android');
    expect(config.server?.url).toBeUndefined();
  });

  it('closes dialogs, goes back and then minimizes [CA-07]', () => {
    let back: (canGoBack: boolean) => void = () => {};
    const driver = {
      onBack: (h: typeof back) => void (back = h),
      minimize: vi.fn(),
      goBack: vi.fn(),
      closeDialog: vi.fn().mockReturnValueOnce(true).mockReturnValue(false),
    };
    handleBackButton(driver);
    back(true);
    expect(driver.goBack).not.toHaveBeenCalled();
    back(true);
    expect(driver.goBack).toHaveBeenCalledOnce();
    back(false);
    expect(driver.minimize).toHaveBeenCalledOnce();
  });
});

describe('native storage', () => {
  it('restores values after reopening [CA-03]', async () => {
    const disk = new Map<string, string>();
    const driver = {
      keys: async () => ({ keys: [...disk.keys()] }),
      get: async ({ key }: { key: string }) => ({
        value: disk.get(key) ?? null,
      }),
      set: async ({ key, value }: { key: string; value: string }) =>
        void disk.set(key, value),
      remove: async ({ key }: { key: string }) => void disk.delete(key),
    };
    const first = createNativeStorage(driver);
    first.set('token', 'abc');
    first.set('gone', '1');
    first.remove('gone');
    expect(first.get('token')).toBe('abc');
    await first.load();

    const second = createNativeStorage(driver);
    await second.load();
    expect(second.get('token')).toBe('abc');
    expect(second.get('gone')).toBeNull();
  });
});

describe('native camera', () => {
  const driver = (over: Partial<CameraDriver> = {}): CameraDriver => ({
    pick: async () => 'local://1',
    read: async () => new Blob(['img'], { type: 'image/jpeg' }),
    clearTemporary: vi.fn(async () => {}),
    scan: async () => 'qr',
    ...over,
  });

  it('returns the photo and clears temporary files [CA-04]', async () => {
    const d = driver();
    const file = await createNativeCamera(d).capture?.('camera');
    expect(file?.name).toBe('nota.jpg');
    expect(await file?.text()).toBe('img');
    expect(d.clearTemporary).toHaveBeenCalledOnce();
  });

  it('clears temporary files on cancel and failure [CA-04]', async () => {
    const cancelled = driver({ pick: () => fail('OS-PLUG-CAMR-0006') });
    expect(await createNativeCamera(cancelled).capture?.('camera')).toBeNull();
    expect(cancelled.clearTemporary).toHaveBeenCalledOnce();
    const denied = driver({ pick: () => fail('OS-PLUG-CAMR-0003') });
    await expect(
      createNativeCamera(denied).capture?.('gallery'),
    ).rejects.toThrow();
    expect(denied.clearTemporary).toHaveBeenCalledOnce();
  });

  it('delivers one code from a shared scanner [CA-04]', async () => {
    const scan = vi.fn(async () => 'qr');
    const camera = createNativeCamera(driver({ scan }));
    const stale = vi.fn();
    const onCode = vi.fn();
    const [first] = await Promise.all([
      camera.scanQr(video, stale),
      camera.scanQr(video, onCode),
    ]);
    first.stop();
    await vi.waitFor(() => expect(onCode).toHaveBeenCalledWith('qr'));
    expect(stale).not.toHaveBeenCalled();
    expect(scan).toHaveBeenCalledOnce();
  });

  it('separates scanner cancellation from failure [CA-04]', async () => {
    const onCancel = vi.fn();
    await createNativeCamera(
      driver({ scan: () => fail('OS-PLUG-BARC-0006') }),
    ).scanQr(video, vi.fn(), onCancel);
    expect(onCancel).toHaveBeenCalledOnce();
    await expect(
      createNativeCamera(
        driver({ scan: () => fail('OS-PLUG-BARC-0007') }),
      ).scanQr(video, vi.fn()),
    ).rejects.toEqual(new CameraError(false));
  });
});

describe('native voice', () => {
  const options = { lang: 'pt-BR', continuous: false, interimResults: true };
  const handlers = () => ({
    onStart: vi.fn(),
    onResult: vi.fn(),
    onError: vi.fn(),
    onEnd: vi.fn(),
  });
  const driver = (over: Partial<SpeechDriver> = {}): SpeechDriver => ({
    available: async () => ({ available: true }),
    requestPermissions: async () => ({ speechRecognition: 'granted' }),
    start: async () => ({ matches: [' dois litros de leite '] }),
    stop: async () => {},
    ...over,
  });

  it('delivers the final transcript [CA-05]', async () => {
    const h = handlers();
    (await createNativeVoice(driver())).create(options, h)?.start();
    await vi.waitFor(() => expect(h.onEnd).toHaveBeenCalledOnce());
    expect(h.onStart).toHaveBeenCalledOnce();
    expect(h.onResult).toHaveBeenCalledWith({
      final: 'dois litros de leite',
      interim: '',
    });
  });

  it('reports missing support and denied permission [CA-05]', async () => {
    const off = await createNativeVoice(
      driver({ available: async () => ({ available: false }) }),
    );
    expect(off.isSupported()).toBe(false);
    const h = handlers();
    const voice = await createNativeVoice(
      driver({
        requestPermissions: async () => ({ speechRecognition: 'denied' }),
      }),
    );
    voice.create(options, h)?.start();
    await vi.waitFor(() =>
      expect(h.onError).toHaveBeenCalledWith('permission'),
    );
  });

  it('drops the result after stopping [CA-05]', async () => {
    let finish: (r: { matches: string[] }) => void = () => {};
    const stop = vi.fn(async () => finish({ matches: ['late'] }));
    const h = handlers();
    const session = (
      await createNativeVoice(
        driver({ start: () => new Promise((r) => (finish = r)), stop }),
      )
    ).create(options, h);
    session?.start();
    await vi.waitFor(() => expect(h.onStart).toHaveBeenCalled());
    session?.stop();
    await vi.waitFor(() => expect(h.onEnd).toHaveBeenCalled());
    expect(h.onResult).not.toHaveBeenCalled();
  });

  it('maps recognizer errors [CA-05]', () => {
    expect(toVoiceError(new Error('No speech input'))).toBe('no_speech');
    expect(toVoiceError(new Error('Network timeout'))).toBe('network');
    expect(toVoiceError(new Error('Audio recording error'))).toBe(
      'audio_capture',
    );
    expect(toVoiceError(new Error('?'))).toBe('unknown');
  });
});

describe('native social auth', () => {
  const driver = (login: GoogleDriver['login']): GoogleDriver => ({
    initialize: vi.fn(async () => {}),
    login,
    logout: vi.fn(async () => {}),
  });

  it('returns the Google credential [CA-06]', async () => {
    const d = driver(async () => ({ idToken: 't', name: 'Ana' }));
    expect(await createNativeGoogle('web-id', d).signIn()).toEqual({
      idToken: 't',
      fullName: 'Ana',
    });
    expect(d.initialize).toHaveBeenCalledWith('web-id');
  });

  it('handles cancellation and missing tokens [CA-06]', async () => {
    const cancelled = createNativeGoogle(
      'id',
      driver(() => fail('USER_CANCELLED')),
    );
    expect(await cancelled.signIn()).toBeNull();
    const empty = createNativeGoogle(
      'id',
      driver(async () => ({ idToken: null, name: null })),
    );
    await expect(empty.signIn()).rejects.toBeInstanceOf(MissingCredentialError);
    expect(
      createNativeSocialAuth(
        undefined,
        driver(() => fail('x')),
      ),
    ).toEqual({ google: null, apple: null });
  });
});

describe('native share', () => {
  it('uses the public origin and maps cancellation [CA-07]', async () => {
    const open = vi.fn(async () => {});
    const share = createNativeShare('https://app.test/', {
      copy: async () => {},
      share: () => fail('', 'Share canceled'),
      open,
    });
    expect(share.publicOrigin()).toBe('https://app.test');
    await expect(share.share({ url: 'u' })).rejects.toMatchObject({
      name: 'AbortError',
    });
    share.openExternal('javascript:alert(1)');
    share.openExternal('https://wa.me/');
    expect(open).toHaveBeenCalledExactlyOnceWith('https://wa.me/');
  });
});

describe('native push', () => {
  const driver = (over: Partial<PushDriver> = {}): PushDriver => ({
    requestPermission: async () => 'granted',
    register: async () => 'fcm-token',
    unregister: vi.fn(async () => {}),
    ...over,
  });

  it('registers and forgets the device token [CA-04]', async () => {
    const d = driver();
    const push = createNativePush(d, createMemoryStorage(), true);
    expect(push.availability()).toBe('ok');
    expect(await push.requestPermission()).toBe(true);
    expect(await push.device?.register()).toBe('fcm-token');
    expect(push.device?.current()).toBe('fcm-token');
    expect(await push.device?.forget()).toBe('fcm-token');
    expect(push.device?.current()).toBeNull();
    expect(await push.device?.forget()).toBeNull();
    expect(d.unregister).toHaveBeenCalledOnce();
  });

  it('is unsupported without Firebase and times out [CA-04]', async () => {
    const off = createNativePush(driver(), createMemoryStorage(), false);
    expect(off.availability()).toBe('unsupported');
    await expect(off.device?.register()).rejects.toThrow();
    const slow = createNativePush(
      driver({ register: () => new Promise(() => {}) }),
      createMemoryStorage(),
      true,
      5,
    );
    await expect(slow.device?.register()).rejects.toThrow(/notificações/);
  });

  it('only opens internal paths [CA-04]', () => {
    expect(notificationPath({ url: '/produtos/1' })).toBe('/produtos/1');
    expect(notificationPath({ url: '//evil.test' })).toBe('/notificacoes');
    expect(notificationPath(null)).toBe('/notificacoes');
  });
});
