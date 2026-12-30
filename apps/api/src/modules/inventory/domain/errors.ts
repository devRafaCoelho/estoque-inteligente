/** Erro de negócio do estoque. A mensagem é exibida ao usuário. */
export abstract class InventoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidQuantityError extends InventoryError {
  constructor(message = 'Quantidade inválida') {
    super(message);
  }
}

export class UnitMismatchError extends InventoryError {
  constructor(
    readonly expected: string,
    readonly received: string,
  ) {
    super(`Unidades diferentes: ${expected} e ${received}`);
  }
}

export class InvalidMoneyError extends InventoryError {
  constructor(message = 'Valor em dinheiro inválido') {
    super(message);
  }
}

export class InsufficientStockError extends InventoryError {
  constructor(
    readonly productId: string,
    readonly requested: number,
    readonly available: number,
    itemName?: string,
  ) {
    super(
      itemName === undefined
        ? `Quantidade a consumir (${requested}) maior que o estoque atual (${available})`
        : `Quantidade de "${itemName}" (${requested}) maior que o estoque (${available}). Marque zerar ou reduza a quantidade.`,
    );
  }
}

export class StockProductNotFoundError extends InventoryError {
  constructor(
    readonly productId: string,
    itemName?: string,
  ) {
    super(
      itemName === undefined
        ? 'Produto não encontrado'
        : `Produto não encontrado: ${itemName}`,
    );
  }
}

type DraftActionName = 'edit' | 'confirm' | 'cancel';

const INTAKE_NOT_DRAFT: Record<DraftActionName, string> = {
  edit: 'Só é possível editar entradas em rascunho',
  confirm: 'Esta entrada já foi confirmada ou cancelada',
  cancel: 'Só é possível cancelar entradas em rascunho',
};

export class IntakeNotDraftError extends InventoryError {
  constructor(
    readonly intakeId: string,
    readonly action: DraftActionName,
  ) {
    super(INTAKE_NOT_DRAFT[action]);
  }
}

export class EmptyConfirmationError extends InventoryError {
  constructor() {
    super('Selecione ao menos um item para confirmar');
  }
}

const STOCK_OUT_NOT_DRAFT: Record<DraftActionName, string> = {
  edit: 'Só é possível editar baixas em rascunho',
  confirm: 'Esta baixa já foi confirmada ou cancelada',
  cancel: 'Só é possível cancelar baixas em rascunho',
};

export class StockOutNotDraftError extends InventoryError {
  constructor(
    readonly stockOutId: string,
    readonly action: DraftActionName,
  ) {
    super(STOCK_OUT_NOT_DRAFT[action]);
  }
}

export class UnlinkedItemError extends InventoryError {
  constructor(readonly itemName: string) {
    super(`Vincule um produto existente para "${itemName}" antes de confirmar`);
  }
}

export class InvalidCursorError extends InventoryError {
  constructor() {
    super('Cursor inválido');
  }
}

export class InvalidItemCountError extends InventoryError {
  constructor(readonly max: number) {
    super(`Um rascunho deve ter de 1 a ${max} itens`);
  }
}

const INVALID_NF_KEY = {
  empty: 'Envie a URL do QR ou a chave de acesso',
  notFound: 'Não encontrei a chave de 44 dígitos',
  length: 'A chave de acesso precisa ter 44 dígitos',
  checkDigit: 'Chave inválida (dígito verificador não confere)',
  state: 'UF da chave não é reconhecida',
  model: 'Só aceitamos NF-e (55) ou NFC-e (65)',
};
export type InvalidNfKeyReason = keyof typeof INVALID_NF_KEY;

export class InvalidNfKeyError extends InventoryError {
  constructor(readonly reason: InvalidNfKeyReason) {
    super(INVALID_NF_KEY[reason]);
  }
}

export class IntakeNotFoundError extends InventoryError {
  constructor() {
    super('Entrada não encontrada');
  }
}

export class InvalidDraftStatusError extends InventoryError {
  constructor() {
    super('Status inválido');
  }
}

const TEXT_PARSE = {
  too_short: 'Informe um texto com pelo menos 3 caracteres',
  no_items:
    'Não consegui identificar itens. Tente: "2kg arroz, 1 leite, 500g feijão"',
  no_consume_items:
    'Não consegui identificar itens. Tente: "dê baixa em 1 leite, 200g de queijo"',
};

export class TextParseError extends InventoryError {
  constructor(readonly reason: keyof typeof TEXT_PARSE) {
    super(TEXT_PARSE[reason]);
  }
}

const RECEIPT_FAILURES = {
  ai_not_configured:
    'Leitura de nota por foto exige IA configurada (AI_API_KEY).',
  empty_image: 'Imagem do cupom vazia ou inválida',
  ai_model_unavailable:
    'Modelo de IA indisponível para visão. Verifique AI_MODEL (ex.: gemini-flash-latest).',
  ai_rate_limited: 'Limite da IA atingido. Aguarde um pouco e tente de novo.',
  ai_auth_failed:
    'IA rejeitou a autenticação. Verifique AI_API_KEY no servidor hospedado.',
  ai_payload_too_large:
    'Imagem grande demais para a IA. Tire a foto mais de perto ou use outra imagem.',
  ai_timeout:
    'A leitura demorou demais no servidor. Tente de novo com outra foto ou use texto.',
  ai_vision_failed:
    'Não consegui ler a foto agora. Tente outra imagem ou use entrada por texto.',
  receipt_unreadable:
    'Não entendi a nota nesta foto. Tire outra (mais nítida e de perto) ou use texto.',
  receipt_empty:
    'Não encontrei itens nesta foto. Confira se é uma nota legível ou use entrada por texto.',
  receipt_invalid:
    'Não consegui estruturar os itens da nota. Tente outra foto ou use texto.',
};
export type ReceiptFailure = keyof typeof RECEIPT_FAILURES;
export const RECEIPT_FAILURE_CODES = Object.keys(
  RECEIPT_FAILURES,
) as ReceiptFailure[];

export class ReceiptParseError extends InventoryError {
  constructor(readonly code: ReceiptFailure) {
    super(RECEIPT_FAILURES[code]);
  }
}

export type NfFailure =
  | 'nf_fetch_failed'
  | 'nf_captcha'
  | 'nf_invalid_qr'
  | 'nf_empty_items'
  | 'nf_ba_qr_required'
  | 'nf_uf_unsupported'
  | 'nf_collector_failed';

export interface NfFailureInfo {
  stateCode?: string;
  supported?: string[];
  consultaUrl?: string;
  portalMessage?: string;
  noAdapter?: boolean;
}

/**
 * Falha na leitura de uma nota. Erros `5xx` vão inteiros para o log, então
 * o que pode vir do portal fica em campos privados.
 */
export class NfCollectionError extends InventoryError {
  readonly #detail: string;
  readonly #info: NfFailureInfo;

  constructor(
    readonly code: NfFailure,
    detail: string,
    info: NfFailureInfo = {},
  ) {
    super(
      info.portalMessage ? 'O portal da SEFAZ recusou a consulta.' : detail,
    );
    this.#detail = detail;
    this.#info = info;
  }

  /** Mensagem exibida ao usuário. */
  get detail(): string {
    return this.#detail;
  }

  get info(): NfFailureInfo {
    return this.#info;
  }
}

export class StockOutNotFoundError extends InventoryError {
  constructor() {
    super('Baixa não encontrada');
  }
}

export class NoMatchingProductsError extends InventoryError {
  constructor() {
    super(
      'Nenhum produto do texto foi encontrado no estoque. Confira os nomes e tente novamente.',
    );
  }
}

export class LinkedProductNotFoundError extends InventoryError {
  constructor(readonly itemName: string) {
    super(`Produto vinculado não encontrado: ${itemName}`);
  }
}

export class IdempotencyKeyReusedError extends InventoryError {
  constructor() {
    super('Esta Idempotency-Key já foi usada com outra requisição');
  }
}
