import { ApiError } from '../../../shared/api-client';

export const OCR_ERROR_KIND = {
  illegible: 'illegible',
  empty: 'empty',
  rateLimit: 'rate_limit',
  unavailable: 'unavailable',
  timeout: 'timeout',
  network: 'network',
  invalid: 'invalid',
  generic: 'generic',
} as const;

export type OcrErrorKind = (typeof OCR_ERROR_KIND)[keyof typeof OCR_ERROR_KIND];

export interface OcrErrorInfo {
  kind: OcrErrorKind;
  message: string;
  canRetry: boolean;
  status?: number;
}

function readField(err: unknown, key: 'name' | 'code' | 'message'): unknown {
  return typeof err === 'object' && err !== null
    ? Reflect.get(err, key)
    : undefined;
}

function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (err instanceof ApiError && err.kind === 'network') return true;
  return /failed to fetch|network/i.test(
    String(readField(err, 'message') || ''),
  );
}

/** Classifica falha de parse-image para UX de retry (F2-4.5). */
export function resolveOcrError(err: unknown): OcrErrorInfo {
  if (
    readField(err, 'name') === 'AbortError' ||
    readField(err, 'code') === 'TIMEOUT'
  ) {
    return {
      kind: OCR_ERROR_KIND.timeout,
      message: 'A leitura demorou demais. Tente de novo ou use texto.',
      canRetry: true,
      status: 408,
    };
  }

  if (isNetworkError(err)) {
    return {
      kind: OCR_ERROR_KIND.network,
      message: 'Sem conexão agora. Verifique a rede e tente de novo.',
      canRetry: true,
    };
  }

  if (!(err instanceof ApiError)) {
    return {
      kind: OCR_ERROR_KIND.generic,
      message: 'Não foi possível ler a nota. Tente outra foto ou use texto.',
      canRetry: true,
    };
  }

  const status = err.status;
  const raw = String(err.message || '').trim();
  const lower = raw.toLowerCase();

  if (status === 429) {
    return {
      kind: OCR_ERROR_KIND.rateLimit,
      message:
        raw || 'Limite diário de leituras atingido. Tente amanhã ou use texto.',
      canRetry: false,
      status,
    };
  }

  if (status === 503) {
    return {
      kind: OCR_ERROR_KIND.unavailable,
      message:
        raw ||
        'Leitura por foto indisponível no momento. Confira a IA no servidor ou use texto.',
      canRetry: false,
      status,
    };
  }

  if (status === 504 || /demorou demais no servidor/i.test(lower)) {
    return {
      kind: OCR_ERROR_KIND.timeout,
      message:
        raw ||
        'A leitura demorou demais no servidor. Tente de novo com outra foto ou use texto.',
      canRetry: true,
      status,
    };
  }

  if (status === 413 || /muito grande/i.test(lower)) {
    return {
      kind: OCR_ERROR_KIND.invalid,
      message: raw || 'Imagem muito grande. Escolha outra foto.',
      canRetry: false,
      status,
    };
  }

  if (
    /não encontrei itens|nenhum item|sem itens/i.test(lower) ||
    /não entendi (o cupom|a nota)/i.test(lower)
  ) {
    return {
      kind: OCR_ERROR_KIND.empty,
      message:
        raw ||
        'Não encontrei itens nesta foto. Tire outra mais nítida ou use texto.',
      canRetry: true,
      status,
    };
  }

  if (
    /ilegív|nítida|outra (imagem|foto)|não consegui (ler|estruturar)/i.test(
      lower,
    )
  ) {
    return {
      kind: OCR_ERROR_KIND.illegible,
      message:
        raw ||
        'Nota ilegível. Tire outra foto (mais perto e com boa luz) ou use texto.',
      canRetry: true,
      status,
    };
  }

  if (status === 400 || status === 422) {
    return {
      kind: OCR_ERROR_KIND.illegible,
      message: raw || 'Não deu para ler esta foto. Tente de novo ou use texto.',
      canRetry: true,
      status,
    };
  }

  return {
    kind: OCR_ERROR_KIND.generic,
    message: raw || 'Não foi possível ler a nota. Tente de novo ou use texto.',
    canRetry: true,
    status,
  };
}

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) return promise;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = Object.assign(new Error('TIMEOUT'), { code: 'TIMEOUT' });
      err.name = 'AbortError';
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}
