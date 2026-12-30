import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraError, createWebCamera } from './camera';
import { createWebPush } from './push';
import { createWebShare } from './share';
import {
  createWebApple,
  createWebGoogle,
  createWebSocialAuth,
} from './social-auth';
import { createMemoryStorage, createWebStorage } from './storage';
import { createWebVoice } from './voice';

afterEach(() => vi.unstubAllGlobals());

const video = {} as HTMLVideoElement;

describe('platform', () => {
  it('stores and removes values [CA-01]', () => {
    const map = new Map<string, string>();
    const backing = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    } as Storage;
    for (const s of [createMemoryStorage(), createWebStorage(backing)]) {
      s.set('k', 'v');
      expect(s.get('k')).toBe('v');
      s.remove('k');
      expect(s.get('k')).toBeNull();
    }
  });

  it('releases the camera after one code [CA-02]', async () => {
    const controls = { stop: vi.fn() };
    let emit: (text: string) => void = () => {};
    const camera = createWebCamera(async (_, onCode) => {
      emit = (text) => onCode(text, controls);
      return controls;
    });
    const onCode = vi.fn();
    await camera.scanQr(video, onCode);
    emit('a');
    emit('b');
    expect(onCode).toHaveBeenCalledExactlyOnceWith('a');
    expect(controls.stop).toHaveBeenCalledOnce();
  });

  it('releases the camera when stopped [CA-02]', async () => {
    const controls = { stop: vi.fn() };
    const scan = await createWebCamera(async () => controls).scanQr(
      video,
      vi.fn(),
    );
    scan.stop();
    expect(controls.stop).toHaveBeenCalledOnce();
  });

  it('classifies camera failures [CA-02]', async () => {
    const busy = Object.assign(new Error('x'), { name: 'AbortError' });
    const camera = createWebCamera(() => Promise.reject(busy));
    await expect(camera.scanQr(video, vi.fn())).rejects.toEqual(
      new CameraError(true),
    );
  });

  it('reports missing speech recognition [CA-03]', () => {
    const voice = createWebVoice({ isSecureContext: true });
    expect(voice.isSupported()).toBe(false);
  });

  it('translates speech results and errors [CA-03]', () => {
    const instances: Fake[] = [];
    class Fake {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 0;
      onstart = null;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: { error: string }) => void) | null = null;
      onend = null;
      start = vi.fn();
      stop = vi.fn();
      constructor() {
        instances.push(this);
      }
    }
    const voice = createWebVoice({
      isSecureContext: true,
      webkitSpeechRecognition: Fake,
    });
    const handlers = {
      onStart: vi.fn(),
      onResult: vi.fn(),
      onError: vi.fn(),
      onEnd: vi.fn(),
    };
    const session = voice.create(
      { lang: 'pt-BR', continuous: true, interimResults: true },
      handlers,
    );
    const fake = instances[0]!;
    fake.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: ' arroz ' } }],
    });
    fake.onerror?.({ error: 'not-allowed' });
    expect(handlers.onResult).toHaveBeenCalledWith({
      final: 'arroz',
      interim: '',
    });
    expect(handlers.onError).toHaveBeenCalledWith('permission');
    session?.dispose();
    expect(fake.onerror).toBeNull();
  });

  it('reports denied push permission [CA-04]', () => {
    const Notification = { permission: 'denied' };
    vi.stubGlobal('Notification', Notification);
    vi.stubGlobal('window', { PushManager: {}, Notification });
    vi.stubGlobal('navigator', { serviceWorker: {}, userAgent: 'Chrome' });
    expect(createWebPush().availability()).toBe('denied');
    vi.stubGlobal('navigator', { serviceWorker: {}, userAgent: 'iPhone' });
    expect(createWebPush().availability()).toBe('ios_install_required');
  });

  it('returns social credentials in a common shape [CA-05]', async () => {
    let callback: (r: { credential?: string }) => void = () => {};
    const signIn = vi
      .fn()
      .mockResolvedValueOnce({
        authorization: { id_token: 'a' },
        user: { name: { firstName: 'Ana', lastName: 'Lima' } },
      })
      .mockRejectedValueOnce({ error: 'popup_closed_by_user' });
    vi.stubGlobal('window', {
      google: {
        accounts: {
          id: {
            initialize: (c: { callback: typeof callback }) => {
              callback = c.callback;
            },
            renderButton: vi.fn(),
          },
        },
      },
      AppleID: { auth: { init: vi.fn(), signIn } },
    });
    const onCredential = vi.fn();
    const host = { replaceChildren: vi.fn() } as unknown as HTMLElement;
    const unmount = await createWebGoogle('id').mount(host, {
      onCredential,
      onMissing: vi.fn(),
    });
    callback({ credential: 'g' });
    unmount();
    callback({ credential: 'g2' });
    expect(onCredential).toHaveBeenCalledExactlyOnceWith({
      idToken: 'g',
      fullName: null,
    });
    const apple = createWebApple('id', 'https://x');
    await apple.prepare();
    await expect(apple.signIn()).resolves.toEqual({
      idToken: 'a',
      fullName: 'Ana Lima',
    });
    await expect(apple.signIn()).resolves.toBeNull();
    expect(createWebSocialAuth({})).toEqual({ google: null, apple: null });
  });

  it('falls back when the clipboard API is missing [CA-06]', async () => {
    const execCommand = vi.fn(() => true);
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('document', {
      createElement: () => ({
        setAttribute: vi.fn(),
        select: vi.fn(),
        style: {},
      }),
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
      execCommand,
    });
    await createWebShare().copy('x');
    expect(execCommand).toHaveBeenCalledWith('copy');
  });
});
