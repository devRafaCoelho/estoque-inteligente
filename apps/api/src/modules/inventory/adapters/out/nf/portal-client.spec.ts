import { describe, expect, it, vi } from 'vitest';
import { PortalClient, type FetchLike } from './portal-client.js';

const policy = { domain: 'fazenda.sp.gov.br' };
const HOME = 'https://www.nfce.fazenda.sp.gov.br/qrcode';
const failed = { code: 'nf_fetch_failed' };
const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

describe('PortalClient', () => {
  it.each([
    'https://evil.test/nfce.fazenda.sp.gov.br',
    'https://evil.test/?u=nfce.fazenda.sp.gov.br',
    'https://fazenda.sp.gov.br.evil.test/',
    'https://evilfazenda.sp.gov.br/',
    'https://fazenda.sp.gov.br@evil.test/',
    'https://www.nfce.fazenda.sp.gov.br:8443/',
    'http://www.nfce.fazenda.sp.gov.br/',
    'file:///etc/passwd',
  ])('refuses %s [CA-08]', async (url) => {
    const fetcher = vi.fn<FetchLike>();
    const client = new PortalClient(policy, fetcher);
    expect(client.allowed(url)).toBeNull();
    await expect(client.request(url)).rejects.toMatchObject(failed);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('does not follow a redirect outside the list [CA-08]', async () => {
    const fetcher = vi.fn<FetchLike>(async () =>
      redirect('http://169.254.169.254/'),
    );
    await expect(
      new PortalClient(policy, fetcher).request(HOME),
    ).rejects.toMatchObject(failed);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('follows allowed redirects keeping cookies [CA-07]', async () => {
    const fetcher = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: '/next', 'set-cookie': 'sid=1; path=/' },
        }),
      )
      .mockResolvedValueOnce(new Response('ok'));
    const res = await new PortalClient(policy, fetcher).request(HOME, {
      form: 'a=1',
    });
    expect(res).toEqual({
      status: 200,
      text: 'ok',
      url: 'https://www.nfce.fazenda.sp.gov.br/next',
    });
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({
      method: 'GET',
      headers: { Cookie: 'sid=1' },
    });
  });

  it('stops after five redirects [CA-08]', async () => {
    const fetcher = vi.fn<FetchLike>(async () => redirect('/again'));
    await expect(
      new PortalClient(policy, fetcher).request(HOME),
    ).rejects.toMatchObject(failed);
    expect(fetcher).toHaveBeenCalledTimes(6);
  });

  it('fails on oversized or slow responses [CA-16]', async () => {
    const big = new PortalClient(
      policy,
      async () => new Response(new Uint8Array(5 * 1024 * 1024 + 1)),
    );
    await expect(big.request(HOME)).rejects.toMatchObject(failed);

    const slow = new PortalClient(
      policy,
      (_url, init) =>
        new Promise((_r, reject) =>
          init.signal?.addEventListener('abort', () => reject(new Error('x'))),
        ),
      20,
    );
    await expect(slow.request(HOME)).rejects.toMatchObject(failed);
  });
});
