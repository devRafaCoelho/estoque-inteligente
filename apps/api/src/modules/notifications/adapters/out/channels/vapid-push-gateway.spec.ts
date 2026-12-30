import { describe, expect, it, vi } from 'vitest';
import webpush from 'web-push';
import { VapidPushGateway } from './vapid-push-gateway.js';

const keys = {
  subject: 'mailto:a@example.com',
  ...webpush.generateVAPIDKeys(),
};
const logger = { info: vi.fn(), warn: vi.fn() };
const sub = { endpoint: 'https://push.example.com/1', p256dh: 'k', auth: 'a' };
const message = { title: 't', body: 'b', tag: 'x', data: {} };

const failing = (statusCode?: number) =>
  new VapidPushGateway(keys, logger, async () => {
    throw Object.assign(new Error('push'), { statusCode });
  });

describe('VapidPushGateway', () => {
  it('is unavailable without valid keys', () => {
    expect(new VapidPushGateway(keys, logger).publicKey).toBe(keys.publicKey);
    expect(
      new VapidPushGateway({ ...keys, privateKey: '' }, logger).publicKey,
    ).toBeNull();
    expect(
      new VapidPushGateway({ ...keys, privateKey: 'bad' }, logger).publicKey,
    ).toBeNull();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('maps push service responses [CA-06]', async () => {
    const ok = new VapidPushGateway(keys, logger, async () => ({
      statusCode: 201,
      body: '',
      headers: {},
    }));
    expect(await ok.send(sub, message)).toEqual({ status: 'delivered' });
    expect(await failing(410).send(sub, message)).toEqual({
      status: 'expired',
    });
    expect(await failing(500).send(sub, message)).toEqual({
      status: 'failed',
      code: 500,
    });
    expect(
      await ok.send({ ...sub, endpoint: 'https://10.0.0.1/x' }, message),
    ).toEqual({ status: 'expired' });
  });
});
