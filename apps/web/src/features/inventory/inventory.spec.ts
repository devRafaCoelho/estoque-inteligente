import {
  IntakeConfirmRequestSchema,
  StockOutConfirmRequestSchema,
  type ProblemExtensions,
} from '@estoque/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { confirmIntake, confirmStockOut } from '../../shared/api/inventory';
import { ApiError } from '../../shared/api-client';
import {
  buildIntakeParsePayload,
  buildIntakePreviewPayload,
  type IntakeFormItem,
} from './lib/intakeForm';
import { NF_ERROR_KIND, resolveNfError } from './lib/nfError';
import { OCR_ERROR_KIND, resolveOcrError, withTimeout } from './lib/ocrError';
import {
  buildStockOutParsePayload,
  buildStockOutPreviewPayload,
  type StockOutFormItem,
} from './lib/stockOutForm';
import { resolveInitialMode, shouldStartInQr } from './lib/intakeMode';
import { textParseSchema } from './lib/textParseSchema';

const DRAFT_ID = '0b0f7a52-6f0e-4c8e-9d55-1f2a3b4c5d6e';
const ITEM_ID = '1c1f7a52-6f0e-4c8e-9d55-1f2a3b4c5d6e';
const PRODUCT_ID = '2d2f7a52-6f0e-4c8e-9d55-1f2a3b4c5d6e';

const intakeItem: IntakeFormItem = {
  id: ITEM_ID,
  productId: PRODUCT_ID,
  name: '  Arroz ',
  quantity: '2.5',
  unit: 'kg',
  category: 'grocery',
  unitPrice: '10.9',
  excluded: false,
  confidence: 0.8,
  matchedExisting: true,
  sortOrder: 7,
  availableQty: 4,
};

const stockOutItem: StockOutFormItem = {
  id: ITEM_ID,
  productId: PRODUCT_ID,
  name: 'Leite',
  quantity: '3',
  unit: 'l',
  excluded: false,
  allowZero: true,
  confidence: 0.9,
  matchedExisting: true,
  availableQty: 2,
  warning: 'exceeds_stock',
  sortOrder: 5,
};

const networkError = () =>
  new ApiError('Sem conexão com o servidor.', 0, { kind: 'network' });

const apiError = (
  status: number,
  message = 'Falhou',
  extensions: ProblemExtensions = {},
) => new ApiError(message, status, { extensions });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('resolveInitialMode', () => {
  it('opens the receipt flow when the query is empty [CA-01]', () => {
    expect(resolveInitialMode(new URLSearchParams())).toBe('photo');
    expect(shouldStartInQr(new URLSearchParams())).toBe(false);
  });

  it('keeps the legacy text mode [CA-06]', () => {
    expect(resolveInitialMode(new URLSearchParams('mode=text'))).toBe('text');
    expect(shouldStartInQr(new URLSearchParams('mode=text'))).toBe(false);
  });

  it('opens photo without auto-starting the QR reader', () => {
    expect(resolveInitialMode(new URLSearchParams('mode=photo'))).toBe('photo');
    expect(shouldStartInQr(new URLSearchParams('mode=photo'))).toBe(false);
  });

  it('opens the form when mode=manual', () => {
    expect(resolveInitialMode(new URLSearchParams('mode=manual'))).toBe(
      'manual',
    );
  });

  it('auto-starts the QR reader when mode=qr', () => {
    expect(shouldStartInQr(new URLSearchParams('mode=qr'))).toBe(true);
  });
});

describe('buildIntakePreviewPayload', () => {
  it('builds a contract-valid confirmation body', () => {
    const body = buildIntakePreviewPayload({
      storeName: ' Mercado ',
      items: [intakeItem],
    });

    expect(body).toEqual({
      storeName: 'Mercado',
      items: [
        {
          id: ITEM_ID,
          productId: PRODUCT_ID,
          name: 'Arroz',
          quantity: 2.5,
          unit: 'kg',
          category: 'grocery',
          unitPrice: 10.9,
          excluded: false,
          confidence: 0.8,
          matchedExisting: true,
          sortOrder: 0,
        },
      ],
    });
    expect(IntakeConfirmRequestSchema.safeParse(body).success).toBe(true);
  });

  it('fills defaults and drops invalid optional numbers', () => {
    const body = buildIntakePreviewPayload({
      storeName: '  ',
      defaultCategory: 'dairy',
      items: [
        { name: 'Queijo', quantity: 'abc', unitPrice: '', confidence: '' },
        { name: 'Iogurte', quantity: 1, unit: 'legacy', unitPrice: -1 },
      ],
    });

    expect(body.storeName).toBeNull();
    expect(body.items[0]).toEqual({
      id: null,
      productId: null,
      name: 'Queijo',
      quantity: 0,
      unit: 'un',
      category: 'dairy',
      unitPrice: null,
      excluded: false,
      confidence: null,
      matchedExisting: false,
      sortOrder: 0,
    });
    expect(body.items[1]).toMatchObject({
      unit: 'un',
      unitPrice: null,
      sortOrder: 1,
    });
  });

  it('serializes equivalent input identically [CA-02]', () => {
    const first = buildIntakePreviewPayload({
      storeName: 'Mercado',
      items: [intakeItem],
    });
    const second = buildIntakePreviewPayload({
      storeName: ' Mercado',
      items: [
        {
          unitPrice: 10.9,
          quantity: 2.5,
          ...Object.fromEntries(
            Object.entries(intakeItem).filter(
              ([key]) => key !== 'quantity' && key !== 'unitPrice',
            ),
          ),
        },
      ],
    });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });
});

describe('buildStockOutPreviewPayload', () => {
  it('builds a contract-valid confirmation body', () => {
    const body = buildStockOutPreviewPayload({ items: [stockOutItem] });

    expect(body).toEqual({
      items: [
        {
          id: ITEM_ID,
          productId: PRODUCT_ID,
          name: 'Leite',
          quantity: 3,
          unit: 'l',
          excluded: false,
          allowZero: true,
          confidence: 0.9,
          matchedExisting: true,
          availableQty: 2,
          warning: 'exceeds_stock',
          sortOrder: 0,
        },
      ],
    });
    expect(StockOutConfirmRequestSchema.safeParse(body).success).toBe(true);
  });

  it('fills defaults for missing fields', () => {
    const body = buildStockOutPreviewPayload({
      items: [{ name: 'Pão', quantity: 1, warning: '' }],
    });

    expect(body.items[0]).toEqual({
      id: null,
      productId: null,
      name: 'Pão',
      quantity: 1,
      unit: 'un',
      excluded: false,
      allowZero: false,
      confidence: null,
      matchedExisting: false,
      availableQty: null,
      warning: null,
      sortOrder: 0,
    });
  });
});

describe('confirmation idempotency', () => {
  /** Simula falha de rede e guarda a chave enviada em cada tentativa. */
  function captureKeys() {
    const keys: (string | null)[] = [];
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      keys.push(new Headers(init?.headers).get('Idempotency-Key'));
      throw new TypeError('Failed to fetch');
    });
    return keys;
  }

  it('reuses the intake key until the content changes [CA-02]', async () => {
    const keys = captureKeys();
    const send = (quantity: number | string) =>
      confirmIntake(
        DRAFT_ID,
        buildIntakePreviewPayload({ items: [{ ...intakeItem, quantity }] }),
      ).catch(() => undefined);

    await send('2');
    await send(2);
    await send(3);

    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('reuses the stock-out key until the content changes [CA-02]', async () => {
    const keys = captureKeys();
    const send = (quantity: number | string) =>
      confirmStockOut(
        DRAFT_ID,
        buildStockOutPreviewPayload({
          items: [{ ...stockOutItem, quantity }],
        }),
      ).catch(() => undefined);

    await send('2');
    await send(2);
    await send(3);

    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });
});

describe('text parsing form', () => {
  const messageFor = (text: string) =>
    textParseSchema.safeParse({ text }).error?.issues[0]?.message;

  it('keeps the validation messages for each limit', () => {
    expect(messageFor(' ab ')).toBe(
      'Descreva o que comprou (mín. 3 caracteres)',
    );
    expect(messageFor('a'.repeat(4001))).toBe('Texto muito longo');
    expect(messageFor('arroz')).toBeUndefined();
  });

  it('trims the text sent to the API', () => {
    expect(buildIntakeParsePayload({ text: ' arroz ' })).toEqual({
      text: 'arroz',
    });
    expect(buildStockOutParsePayload({ text: ' leite ' })).toEqual({
      text: 'leite',
    });
  });
});

describe('resolveNfError', () => {
  it('maps network failures', () => {
    const expected = {
      kind: NF_ERROR_KIND.network,
      message: 'Sem conexão agora. Verifique a rede ou use a foto da nota.',
      fallbackPhoto: true,
      canRetryQr: true,
      needsState: false,
    };
    expect(resolveNfError(networkError())).toEqual(expected);
    expect(resolveNfError(new TypeError('x'))).toEqual(expected);
  });

  it('maps unknown errors to a generic fallback', () => {
    expect(resolveNfError(new Error('boom'))).toMatchObject({
      kind: NF_ERROR_KIND.generic,
      fallbackPhoto: true,
    });
    expect(resolveNfError(null).kind).toBe(NF_ERROR_KIND.generic);
  });

  it.each([
    [422, { fallback: 'photo' }],
    [502, {}],
    [422, { code: 'nf_captcha' }],
    [422, { code: 'nf_fetch_failed' }],
    [422, { code: 'nf_collector_failed' }],
  ])('offers the photo when SEFAZ is unavailable (%i %o)', (status, ext) => {
    expect(resolveNfError(apiError(status, 'SEFAZ fora', ext))).toMatchObject({
      kind: NF_ERROR_KIND.sefazUnavailable,
      message: 'SEFAZ fora',
      fallbackPhoto: true,
      canRetryQr: true,
      status,
    });
  });

  it('asks for the state when it is required', () => {
    expect(
      resolveNfError(apiError(422, 'Falhou', { code: 'nf_state_required' })),
    ).toMatchObject({
      kind: NF_ERROR_KIND.stateRequired,
      needsState: true,
      fallbackPhoto: false,
    });
  });

  it('reads supported states from the error extensions', () => {
    const error = ApiError.fromResponse(422, {
      detail: 'UF sem suporte',
      code: 'nf_uf_unsupported',
      supported: ['sp', 'mg'],
    });
    expect(resolveNfError(error)).toEqual({
      kind: NF_ERROR_KIND.ufUnsupported,
      message: 'UF sem suporte',
      fallbackPhoto: true,
      canRetryQr: false,
      needsState: false,
      status: 422,
      code: 'nf_uf_unsupported',
      supportedStates: ['SP', 'MG'],
    });
  });

  it.each([
    [422, 'nf_empty_items', NF_ERROR_KIND.empty],
    [422, 'nf_ba_qr_required', NF_ERROR_KIND.invalid],
    [422, 'nf_invalid_qr', NF_ERROR_KIND.invalid],
    [422, 'nf_invalid_payload', NF_ERROR_KIND.invalid],
    [400, '', NF_ERROR_KIND.invalid],
    [500, '', NF_ERROR_KIND.generic],
  ])('maps status %i and code "%s" to %s', (status, code, kind) => {
    expect(resolveNfError(apiError(status, 'Falhou', { code }))).toMatchObject({
      kind,
      code,
      status,
    });
  });
});

describe('resolveOcrError', () => {
  it('maps network failures', () => {
    const expected = {
      kind: OCR_ERROR_KIND.network,
      message: 'Sem conexão agora. Verifique a rede e tente de novo.',
      canRetry: true,
    };
    expect(resolveOcrError(networkError())).toEqual(expected);
    expect(resolveOcrError(new TypeError('x'))).toEqual(expected);
  });

  it('maps unknown errors to a generic retryable error', () => {
    expect(resolveOcrError(new Error('boom'))).toEqual({
      kind: OCR_ERROR_KIND.generic,
      message: 'Não foi possível ler a nota. Tente outra foto ou use texto.',
      canRetry: true,
    });
  });

  it('maps a client timeout', async () => {
    vi.useFakeTimers();
    const pending = withTimeout(new Promise<never>(() => {}), 1000).catch(
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(1000);

    expect(resolveOcrError(await pending)).toMatchObject({
      kind: OCR_ERROR_KIND.timeout,
      canRetry: true,
      status: 408,
    });
  });

  it.each([
    [429, 'Limite', OCR_ERROR_KIND.rateLimit, false],
    [503, 'Fora do ar', OCR_ERROR_KIND.unavailable, false],
    [504, 'Lento', OCR_ERROR_KIND.timeout, true],
    [413, 'Grande', OCR_ERROR_KIND.invalid, false],
    [422, 'Não encontrei itens', OCR_ERROR_KIND.empty, true],
    [422, 'Foto ilegível', OCR_ERROR_KIND.illegible, true],
    [400, 'Falhou', OCR_ERROR_KIND.illegible, true],
    [500, 'Falhou', OCR_ERROR_KIND.generic, true],
  ])('maps %i "%s" to %s', (status, message, kind, canRetry) => {
    expect(resolveOcrError(apiError(status, message))).toEqual({
      kind,
      message,
      canRetry,
      status,
    });
  });
});
