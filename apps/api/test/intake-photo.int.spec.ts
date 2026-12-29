import fs from 'node:fs';
import { IntakeResponseSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { UnavailableReceiptParser } from '../src/modules/inventory/adapters/out/ai/unavailable-receipt-parser.js';
import {
  RECEIPT_PARSER,
  type ReceiptParser,
} from '../src/modules/inventory/application/ports/receipt-parser.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';

const working: ReceiptParser = {
  parse: async () => ({
    action: 'add',
    parser: 'vision',
    storeName: 'Mercado',
    items: [
      {
        name: 'Arroz',
        quantity: 1,
        unit: 'kg',
        category: 'grocery',
        unitPrice: 12.9,
        confidence: 0.85,
      },
    ],
  }),
};

describe('POST /api/intakes/parse-image', () => {
  let app: ContractApp;
  let current = working;

  const upload = (
    token: string,
    file?: { type?: string; size?: number; field?: string } | null,
  ) => {
    const form = new FormData();
    if (file !== null) {
      form.append(
        file?.field ?? 'image',
        new Blob([new Uint8Array(file?.size ?? 1000)], {
          type: file?.type ?? 'image/jpeg',
        }),
        'cupom.jpg',
      );
    }
    return fetch(`${app.url}/api/intakes/parse-image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  };

  beforeAll(async () => {
    app = await startContractApp(
      [
        [
          RECEIPT_PARSER,
          { parse: (i, h) => current.parse(i, h) } satisfies ReceiptParser,
        ],
      ],
      { AI_PARSE_DAILY_LIMIT: '4', UPLOAD_MAX_MB: '1' },
    );
  });
  afterAll(() => app.close());

  it('drafts from a photo keeping only metadata [CA-03]', async () => {
    const { token } = await app.signUp();
    const spies = [
      vi.spyOn(fs, 'createWriteStream'),
      vi.spyOn(fs, 'writeFile'),
      vi.spyOn(fs, 'writeFileSync'),
      vi.spyOn(fs.promises, 'writeFile'),
    ];
    try {
      const { intake } = await app.ok(upload(token), IntakeResponseSchema, 201);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
      expect(intake).toMatchObject({
        source: 'receipt_photo',
        parser: 'vision',
        storeName: 'Mercado',
        mediaUrl: null,
        items: [{ name: 'Arroz', unitPrice: 12.9 }],
      });
      const row = await app
        .get(PrismaService)
        .stockIntake.findUniqueOrThrow({ where: { id: intake.id } });
      expect(row).not.toHaveProperty('mediaUrl');
      expect(row.rawPayload).toEqual({
        parser: 'vision',
        action: 'add',
        storeName: 'Mercado',
        modelItems: [expect.objectContaining({ name: 'Arroz' })],
        mimeType: 'image/jpeg',
        originalName: 'cupom.jpg',
        sizeBytes: 1000,
        aiConfigured: true,
      });
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  it('keeps the upload errors [CA-04]', async () => {
    const { token } = await app.signUp();
    await app.fail(
      upload(token, null),
      400,
      'Envie uma imagem no campo image (JPG, PNG ou WebP)',
    );
    await app.fail(
      upload(token, { type: 'application/pdf' }),
      400,
      'Use imagem JPG, PNG ou WebP',
    );
    await app.fail(
      upload(token, { size: 1024 * 1024 + 1 }),
      413,
      'Imagem muito grande (máximo 1 MB)',
    );
    await app.fail(
      upload(token, { field: 'photo' }),
      400,
      'Campo de arquivo deve se chamar image',
    );

    const other = await app.signUp();
    current = new UnavailableReceiptParser();
    try {
      await app.fail(
        upload(other.token),
        503,
        'Leitura de nota por foto exige IA configurada (AI_API_KEY).',
      );
    } finally {
      current = working;
    }
  });

  it('shares the daily limit with text [CA-05]', async () => {
    const { token } = await app.signUp();
    for (let i = 0; i < 4; i++) {
      await app.ok(
        app.call('POST', '/api/intakes/parse-text', {
          token,
          body: { text: '1 leite' },
        }),
        IntakeResponseSchema,
        201,
      );
    }
    const problem = await app.fail(upload(token, null), 429);
    expect(problem.details).toMatchObject({ code: 'ai_daily_limit' });
  });

  it('moves the route out of legacy [CA-18]', async () => {
    const { token } = await app.signUp();
    await app.expectMigrated([['POST', '/api/intakes/parse-image']], token);
    const doc = await (await app.call('GET', '/api/docs-json')).text();
    expect(doc).toContain('multipart/form-data');
  });
});
