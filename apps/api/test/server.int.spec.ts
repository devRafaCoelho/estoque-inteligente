import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  startApiServer,
  type TestApiServer,
  type UploadedFile,
} from './api-server.js';
import { createMigratedDatabase, prismaCli, query } from './database.js';
import { readProblem } from './probe.controller.js';

const ORIGIN = { Origin: 'http://localhost:5173' };

describe('API server', () => {
  let s: TestApiServer;
  let auth: Record<string, string>;

  beforeAll(async () => {
    const db = await createMigratedDatabase();
    await prismaCli(db, 'db', 'seed');
    s = await startApiServer(db);
    const [user] = await query<{ id: string; email: string }>(
      db,
      `INSERT INTO users (first_name, email) VALUES ('Ana', 'ana@example.com') RETURNING id, email`,
    );
    if (!user) throw new Error('Usuário de teste não criado.');
    auth = { Authorization: `Bearer ${s.legacyToken(user)}` };
  });
  afterAll(() => s.close());

  it.each(['/api/docs', '/api/docs-json', '/api/docs/swagger-ui.css'])(
    'serves %s',
    async (path) => {
      expect((await fetch(s.url + path)).status).toBe(200);
    },
  );

  it('serves /health', async () => {
    const res = await fetch(`${s.url}/health`);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it.each(['/does-not-exist', '/api/chat/abc', '/api-docs'])(
    'answers %s with a 404 problem [CA-01]',
    async (path) => {
      const res = await fetch(s.url + path, { headers: auth });
      const id = res.headers.get('x-request-id');
      expect(id).toBeTruthy();
      expect((await readProblem(res)).status).toBe(404);
      const log = s.logs().find((l) => l.requestId === id && 'method' in l);
      expect(log).toMatchObject({ route: path, status: 404 });
      expect(log).not.toHaveProperty('upstream');
    },
  );

  it('handles CORS and missing tokens [CA-03]', async () => {
    const preflight = await fetch(`${s.url}/api/chat/messages`, {
      method: 'OPTIONS',
      headers: {
        ...ORIGIN,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(
      ORIGIN.Origin,
    );
    const blocked = await fetch(`${s.url}/health`, {
      headers: { Origin: 'https://unknown.test' },
    });
    expect(blocked.headers.get('access-control-allow-origin')).toBeNull();
    const missing = await fetch(`${s.url}/api/chat/session`, {
      headers: ORIGIN,
    });
    expect((await readProblem(missing)).status).toBe(401);
  });

  it('rejects malformed JSON [CA-03]', async () => {
    const res = await fetch(`${s.url}/api/chat/messages`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: '{"email":',
    });
    expect((await readProblem(res)).status).toBe(400);
  });

  describe('multipart upload', () => {
    const upload = (content: Uint8Array<ArrayBuffer>): RequestInit => {
      const form = new FormData();
      form.append('image', new Blob([content], { type: 'image/png' }), 'r.png');
      return { method: 'POST', headers: auth, body: form };
    };

    it('delivers the file in memory without writing to disk [CA-03]', async () => {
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

    it('rejects a file above the limit with 413 [CA-03]', async () => {
      const content = new Uint8Array(1024 * 1024 + 1);

      const res = await fetch(
        `${s.url}/api/intakes/parse-image`,
        upload(content),
      );

      expect(res.status).toBe(413);
      expect(await res.json()).toMatchObject({
        detail: 'Imagem muito grande (máximo 1 MB)',
      });
    });
  });
});
