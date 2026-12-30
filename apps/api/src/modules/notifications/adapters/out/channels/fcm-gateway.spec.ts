import { generateKeyPairSync } from 'node:crypto';
import { jwtVerify } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { HttpFcmGateway } from './fcm-gateway.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const account = JSON.stringify({
  project_id: 'demo-app',
  client_email: 'push@demo-app.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
});
const logger = { info: vi.fn(), warn: vi.fn() };
const message = { title: 't', body: 'b', tag: 'x', data: { id: '1' } };
const failure = (status: number, errorCode?: string, text = '') =>
  Response.json(
    { error: { message: text, details: [{ errorCode }] } },
    { status },
  );

function fakeGoogle(reply: () => Response = () => Response.json({})) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher: typeof fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return String(url).includes('oauth2')
      ? Response.json({ access_token: 'access', expires_in: 3600 })
      : reply();
  };
  const oauth = () => calls.filter((c) => c.url.includes('oauth2'));
  return { calls, fetcher, oauth };
}

describe('HttpFcmGateway', () => {
  it('is unavailable without a valid credential [CA-03]', async () => {
    const off = new HttpFcmGateway('', logger);
    expect(off.available).toBe(false);
    expect(await off.send('d', message)).toEqual({
      status: 'failed',
      code: null,
    });
    expect(new HttpFcmGateway('{"project_id":"x"}', logger).available).toBe(
      false,
    );
    expect(logger.warn).toHaveBeenCalledOnce();
    const encoded = Buffer.from(account).toString('base64');
    expect(new HttpFcmGateway(encoded, logger).available).toBe(true);
  });

  it('sends with a reused OAuth token [CA-02]', async () => {
    const google = fakeGoogle();
    let now = Date.now();
    const fcm = new HttpFcmGateway(account, logger, google.fetcher, () => now);
    expect(
      await Promise.all([fcm.send('d1', message), fcm.send('d2', message)]),
    ).toEqual([{ status: 'delivered' }, { status: 'delivered' }]);
    expect(google.oauth()).toHaveLength(1);

    const form = google.oauth()[0]?.init.body as URLSearchParams;
    const { payload } = await jwtVerify(form.get('assertion') ?? '', publicKey);
    expect(payload.iss).toBe('push@demo-app.iam.gserviceaccount.com');

    const sent = google.calls[1];
    expect(sent?.url).toBe(
      'https://fcm.googleapis.com/v1/projects/demo-app/messages:send',
    );
    expect(sent?.init.headers).toMatchObject({
      Authorization: 'Bearer access',
    });
    expect(JSON.parse(String(sent?.init.body))).toMatchObject({
      message: {
        token: 'd1',
        notification: { title: 't', body: 'b' },
        data: { id: '1' },
        android: { notification: { tag: 'x', channel_id: 'alerts' } },
      },
    });

    now += 3600_000;
    await fcm.send('d1', message);
    expect(google.oauth()).toHaveLength(2);
  });

  it.each<[() => Response, object]>([
    [() => failure(404, 'UNREGISTERED'), { status: 'expired' }],
    [() => failure(403, 'SENDER_ID_MISMATCH'), { status: 'expired' }],
    [
      () =>
        failure(400, 'INVALID_ARGUMENT', 'not a valid FCM registration token'),
      { status: 'expired' },
    ],
    [
      () => failure(400, 'INVALID_ARGUMENT', 'Invalid JSON payload'),
      { status: 'failed', code: 400 },
    ],
    [
      () => new Response('down', { status: 503 }),
      { status: 'failed', code: 503 },
    ],
  ])('maps FCM failures [CA-02] %#', async (reply, expected) => {
    const fcm = new HttpFcmGateway(account, logger, fakeGoogle(reply).fetcher);
    expect(await fcm.send('d', message)).toEqual(expected);
  });

  it('reports OAuth and network failures [CA-02]', async () => {
    const denied = new HttpFcmGateway(
      account,
      logger,
      async () => new Response('', { status: 400 }),
    );
    expect(await denied.send('d', message)).toEqual({
      status: 'failed',
      code: 400,
    });
    const offline = new HttpFcmGateway(account, logger, () =>
      Promise.reject(new Error('offline')),
    );
    expect(await offline.send('d', message)).toEqual({
      status: 'failed',
      code: null,
    });
  });
});
