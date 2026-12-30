import { afterEach, describe, expect, it, vi } from 'vitest';
import { platform } from '../../platform';
import { createNativePush } from '../../platform/push/native';
import { createMemoryStorage } from '../../platform/storage';
import { api } from '../api-client';
import {
  disablePush,
  enablePush,
  refreshDevicePush,
  releaseDevicePush,
} from './notifications';

const web = platform.push;
const config = {
  supported: false,
  vapidPublicKey: '',
  fcmSupported: true,
  pushEnabled: true,
  subscriptions: 1,
};

function native(token = 'new') {
  const push = createNativePush(
    {
      requestPermission: async () => 'granted',
      register: async () => token,
      unregister: async () => {},
    },
    createMemoryStorage(),
    true,
  );
  platform.push = push;
  const post = vi.spyOn(api, 'post').mockResolvedValue(config);
  const calls = () => post.mock.calls.map(([path, , body]) => [path, body]);
  return { device: push.device!, calls };
}

afterEach(() => {
  platform.push = web;
  vi.restoreAllMocks();
});

const BASE = '/api/notifications/push/devices';

describe('device push routing', () => {
  it('registers and removes the device [CA-04]', async () => {
    const { calls } = native();
    expect(await enablePush({ ...config, fcmSupported: undefined })).toBeNull();
    await enablePush(config);
    await disablePush('unused');
    expect(calls()).toEqual([
      [BASE, { token: 'new' }],
      [`${BASE}/remove`, { token: 'new' }],
    ]);
  });

  it('replaces a rotated token and releases on logout [CA-04]', async () => {
    const { device, calls } = native();
    const register = vi.spyOn(device, 'register');
    vi.spyOn(device, 'current').mockReturnValueOnce('old');
    await refreshDevicePush(device);
    expect(register).toHaveBeenCalled();
    releaseDevicePush();
    expect(device.current()).toBeNull();
    expect(calls()).toEqual([
      [BASE, { token: 'new' }],
      [`${BASE}/remove`, { token: 'old' }],
      [`${BASE}/remove`, { token: 'new' }],
    ]);
  });
});
