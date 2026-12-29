import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { Controller, Get, Param } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Public } from '../src/shared/auth/auth.decorators.js';
import { createMigratedDatabase, prismaCli, query } from './database.js';
import {
  startSingleProcess,
  type SingleProcess,
  type UploadedFile,
} from './single-process.js';

@Public()
@Controller('api/notifications')
class MigratedController {
  @Get('migrated/:id')
  read(@Param('id') id: string) {
    return { from: 'nest', id };
  }
}

const ORIGIN = { Origin: 'http://localhost:5173' };
const COMPARED_HEADERS = [
  'content-type',
  'access-control-allow-origin',
  'access-control-allow-methods',
  'access-control-allow-headers',
  'vary',
];

async function snapshot(base: string, path: string, init?: RequestInit) {
  const res = await fetch(base + path, init);
  return {
    status: res.status,
    headers: COMPARED_HEADERS.map((name) => res.headers.get(name)),
    body: await res.text(),
  };
}

const JSON_ROUTE = '/api/notifications/push/unsubscribe';

const postJson = (
  body: string,
  headers: Record<string, string> = {},
): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body,
});

describe('single process', () => {
  let s: SingleProcess;
  let auth: Record<string, string>;

  async function expectParity(path: string, init?: () => RequestInit) {
    const expected = await snapshot(s.legacyUrl, path, init?.());
    const actual = await snapshot(s.url, path, init?.());
    expect(actual).toEqual(expected);
    return actual;
  }

  const lastUpstream = () =>
    s.logs().findLast((log) => 'upstream' in log)?.upstream;

  beforeAll(async () => {
    const db = await createMigratedDatabase();
    await prismaCli(db, 'db', 'seed');
    s = await startSingleProcess(db, [MigratedController]);
    // Usuário criado direto no banco, sem depender das rotas de conta.
    const [user] = await query<{ id: string; email: string }>(
      db,
      `INSERT INTO users (first_name, email) VALUES ('Ana', 'ana@example.com') RETURNING id, email`,
    );
    if (!user) throw new Error('Usuário de teste não criado.');
    auth = { Authorization: `Bearer ${s.legacyToken(user)}` };
  });
  afterAll(() => s.close());

  it.each(['/api/docs', '/api/docs-json', '/api/docs/swagger-ui.css'])(
    'serves %s from Nest [CA-02]',
    async (path) => {
      const res = await fetch(s.url + path);

      expect(res.status).toBe(200);
      expect(lastUpstream()).toBe('nest');
    },
  );

  it('serves /health from Nest [CA-02]', async () => {
    // Só o Nest recusa uma origem desconhecida sem erro.
    const res = await fetch(`${s.url}/health`, {
      headers: { Origin: 'https://unknown.test' },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it.each(['/api/notifications', '/api-docs/'])(
    'serves %s from legacy [CA-02]',
    async (path) => {
      await expectParity(path, () => ({ headers: auth }));

      expect(lastUpstream()).toBe('legacy');
    },
  );

  it('splits routes under the same prefix [CA-03]', async () => {
    const migrated = await fetch(`${s.url}/api/notifications/migrated/7`);
    const legacy = await expectParity('/api/notifications/abc/read', () => ({
      method: 'POST',
      headers: auth,
    }));

    expect(await migrated.json()).toEqual({ from: 'nest', id: '7' });
    expect(legacy.status).toBeGreaterThanOrEqual(400);
    expect(lastUpstream()).toBe('legacy');
  });

  it('keeps valid JSON handling [CA-04]', async () => {
    const res = await expectParity(JSON_ROUTE, () =>
      postJson(JSON.stringify({ endpoint: 'invalid' }), auth),
    );
    expect(res.status).toBe(422);

    const ok = await expectParity(JSON_ROUTE, () =>
      postJson(JSON.stringify({ endpoint: 'https://push.test/1' }), auth),
    );
    expect(ok.status).toBe(200);
  });

  it.each([
    [
      'larger than the Nest limit',
      JSON.stringify({ x: 'a'.repeat(1_500_000) }),
    ],
    ['above the legacy limit', JSON.stringify({ x: 'a'.repeat(2_200_000) })],
    ['invalid', '{"email":'],
  ])('keeps handling of JSON %s [CA-04]', async (_name, body) => {
    await expectParity(JSON_ROUTE, () => postJson(body, auth));
  });

  describe('multipart upload', () => {
    const upload = (content: Uint8Array<ArrayBuffer>): RequestInit => {
      const form = new FormData();
      form.append('image', new Blob([content], { type: 'image/png' }), 'r.png');
      return { method: 'POST', headers: auth, body: form };
    };

    it('delivers the file in memory without writing to disk [CA-05]', async () => {
      const received: UploadedFile[] = [];
      s.stubReceiptParser((file) => {
        received.push(file);
        return { size: file.buffer.length };
      });
      const content = new Uint8Array(randomBytes(300_000));
      const spies = [
        vi.spyOn(fs, 'createWriteStream'),
        vi.spyOn(fs, 'writeFile'),
        vi.spyOn(fs, 'writeFileSync'),
        vi.spyOn(fs.promises, 'writeFile'),
      ];

      try {
        const res = await fetch(
          `${s.url}/api/intakes/parse-image`,
          upload(content),
        );

        expect(res.status).toBe(201);
        expect(received[0]?.buffer.equals(content)).toBe(true);
        expect(received[0]?.path).toBeUndefined();
        for (const spy of spies) expect(spy).not.toHaveBeenCalled();
      } finally {
        for (const spy of spies) spy.mockRestore();
      }
    });

    it('rejects a file above the limit with 413 [CA-05]', async () => {
      const content = new Uint8Array(1024 * 1024 + 1);

      const res = await fetch(
        `${s.url}/api/intakes/parse-image`,
        upload(content),
      );

      expect(res.status).toBe(413);
      expect(await res.json()).toMatchObject({
        error: 'Imagem muito grande (máximo 1 MB)',
      });
    });
  });

  it.each<[string, string, RequestInit]>([
    [
      'preflight',
      JSON_ROUTE,
      {
        method: 'OPTIONS',
        headers: {
          ...ORIGIN,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'authorization,content-type',
        },
      },
    ],
    ['public route', '/api/nf/coverage', { headers: ORIGIN }],
    [
      'blocked origin',
      '/api/nf/coverage',
      { headers: { Origin: 'https://unknown.test' } },
    ],
    ['missing token', '/api/chat/session', { headers: ORIGIN }],
    ['unknown route', '/does-not-exist', {}],
    ['shared link', '/api/shopping-lists/shares/public/unknown-link', {}],
  ])('keeps the legacy response for %s [CA-06]', async (_n, path, init) => {
    await expectParity(path, () => init);
  });
});
