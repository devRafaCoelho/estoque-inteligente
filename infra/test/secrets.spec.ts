import type { SSMClient } from '@aws-sdk/client-ssm';
import { describe, expect, it, vi } from 'vitest';
import {
  listSecrets,
  setSecret,
  syncSecrets,
} from '../scripts/secrets-core.js';

function setup() {
  const store = new Map<string, string>([
    ['/estoque-inteligente/prod/OTHER', 'x'],
  ]);
  const inputs: Record<string, unknown>[] = [];
  const send = async ({ input }: { input: Record<string, string> }) => {
    inputs.push(input);
    if (input.Value) {
      store.set(input.Name ?? '', input.Value);
      return {};
    }
    return { Parameters: [...store].map(([Name, Value]) => ({ Name, Value })) };
  };
  const out: string[] = [];
  return {
    ssm: { send } as Pick<SSMClient, 'send'>,
    inputs,
    out,
    print: (line: string) => void out.push(line),
  };
}

describe('secrets', () => {
  it('stores a SecureString without printing it [CA-01]', async () => {
    const { ssm, inputs, out, print } = setup();
    await setSecret(ssm, 'JWT_SECRET', 'valor-secreto\n', print);
    await listSecrets(ssm, print);
    expect(inputs[0]).toMatchObject({
      Type: 'SecureString',
      Tier: 'Standard',
      Value: 'valor-secreto',
    });
    expect(out).toEqual(['JWT_SECRET gravado.', 'JWT_SECRET']);
    await expect(setSecret(ssm, 'PORT', '1', print)).rejects.toThrow(
      /desconhecido/,
    );
    await expect(
      setSecret(ssm, 'INTERNAL_JOBS_SECRET', 'curto', print),
    ).rejects.toThrow(/32/);
  });

  it('writes to Render only with --apply [CA-02]', async () => {
    const { ssm, inputs, out, print } = setup();
    await setSecret(ssm, 'JWT_SECRET', 'valor-secreto', print);
    const fetcher = vi.fn<typeof fetch>(async () => new Response('{}'));
    const env = { RENDER_API_KEY: 'k', RENDER_SERVICE_ID: 'srv-1' };

    await syncSecrets(ssm, { apply: false, env, print, fetcher });
    expect(fetcher).not.toHaveBeenCalled();
    expect(inputs.at(-1)?.WithDecryption).toBe(false);

    await syncSecrets(ssm, { apply: true, env, print, fetcher });
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0]).toMatchObject([
      'https://api.render.com/v1/services/srv-1/env-vars/JWT_SECRET',
      { method: 'PUT', body: '{"value":"valor-secreto"}' },
    ]);
    expect(out.join()).not.toContain('valor-secreto');
    await expect(
      syncSecrets(ssm, { apply: true, env: {}, print }),
    ).rejects.toThrow(/RENDER/);
  });
});
