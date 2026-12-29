import type { DomainErrorRegistry } from '../../../../../shared/errors/domain-error.registry.js';
import type { Problem } from '../../../../../shared/errors/problem.js';
import {
  InsufficientStockError,
  EmptyConfirmationError,
  UnlinkedItemError,
  IntakeNotDraftError,
  LinkedProductNotFoundError,
  IntakeNotFoundError,
  InventoryError,
  InvalidCursorError,
  InvalidNfKeyError,
  NfCollectionError,
  type NfFailure,
  InvalidDraftStatusError,
  ReceiptParseError,
  StockOutNotDraftError,
  StockOutNotFoundError,
  StockProductNotFoundError,
  type ReceiptFailure,
} from '../../../domain/errors.js';

// Só os códigos que o legado expunha seguem em `details`.
const RECEIPT: Partial<Record<ReceiptFailure, [number, boolean]>> = {
  ai_not_configured: [503, false],
  empty_image: [400, false],
  ai_model_unavailable: [503, false],
  ai_rate_limited: [429, false],
  ai_auth_failed: [503, true],
  ai_payload_too_large: [413, true],
  ai_timeout: [504, true],
  ai_vision_failed: [422, true],
};

const NF_GATEWAY = new Set<NfFailure>([
  'nf_fetch_failed',
  'nf_captcha',
  'nf_collector_failed',
]);

export function toProblem(error: InventoryError): Problem {
  const detail = error.message;
  if (error instanceof InvalidNfKeyError) {
    return {
      status: 400,
      detail,
      details: { code: 'nf_invalid_payload', reason: error.reason },
    };
  }
  if (error instanceof NfCollectionError) {
    const { stateCode, supported, consultaUrl, portalMessage } = error.info;
    return {
      status: NF_GATEWAY.has(error.code) ? 502 : 422,
      detail: error.detail,
      details: {
        code: error.code,
        ...(stateCode && { stateCode }),
        ...(supported && { supported }),
        ...(consultaUrl && { consultaUrl }),
        ...(portalMessage && { portalMessage }),
        fallback: 'photo',
      },
    };
  }
  if (error instanceof ReceiptParseError) {
    const [status, exposed] = RECEIPT[error.code] ?? [422, false];
    return exposed
      ? { status, detail, details: { code: error.code } }
      : { status, detail };
  }
  if (
    error instanceof IntakeNotFoundError ||
    error instanceof LinkedProductNotFoundError ||
    error instanceof StockOutNotFoundError ||
    error instanceof StockProductNotFoundError
  ) {
    return { status: 404, detail };
  }
  if (
    error instanceof IntakeNotDraftError ||
    error instanceof EmptyConfirmationError ||
    error instanceof UnlinkedItemError ||
    error instanceof InsufficientStockError ||
    error instanceof StockOutNotDraftError ||
    error instanceof InvalidDraftStatusError
  ) {
    return { status: 400, detail };
  }
  if (error instanceof InvalidCursorError) {
    return {
      status: 422,
      detail,
      errors: [{ field: 'cursor', message: detail }],
    };
  }
  return { status: 422, detail };
}

export function registerInventoryErrors(registry: DomainErrorRegistry): void {
  registry.register(InventoryError, toProblem);
}
