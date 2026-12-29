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
