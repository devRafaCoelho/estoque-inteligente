import { InvalidQuantityError, UnitMismatchError } from './errors.js';

export const STOCK_UNITS = [
  'un',
  'g',
  'kg',
  'ml',
  'l',
  'pack',
  'can',
  'bottle',
  'box',
  'other',
] as const;
export type StockUnit = (typeof STOCK_UNITS)[number];

export const PRODUCT_CATEGORIES = [
  'cleaning',
  'hygiene',
  'produce',
  'grocery',
  'dairy',
  'beverages',
  'frozen',
  'household',
  'other',
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const isStockUnit = (value: string): value is StockUnit =>
  (STOCK_UNITS as readonly string[]).includes(value);

/**
 * Converte um decimal não negativo em inteiro com `places` casas,
 * arredondando metade para cima. Lê a representação decimal do número,
 * então 1,005 vira 101 centavos mesmo que `1.005 * 100` dê 100,49999.
 */
export function toFixedPoint(value: number, places: number): number {
  const [mantissa = '0', exponent = '0'] = String(value).split('e');
  const [whole = '0', fraction = ''] = mantissa.split('.');
  const digits = whole + fraction;
  const kept = whole.length + Number(exponent) + places;
  if (kept < 0) return 0;
  const padded = digits.padEnd(kept + 1, '0');
  const truncated = Number(padded.slice(0, kept) || '0');
  return Number(padded[kept]) >= 5 ? truncated + 1 : truncated;
}

/** Representação decimal exata de um inteiro em ponto fixo. */
export function fromFixedPoint(value: number, places: number): string {
  const digits = String(value).padStart(places + 1, '0');
  return `${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

const PLACES = 3;
/** Capacidade das colunas `NUMERIC(12, 3)`. */
export const MAX_THOUSANDTHS = 999_999_999_999;

/** Quantidade não negativa, com unidade e três casas decimais. */
export class Quantity {
  private constructor(
    readonly thousandths: number,
    readonly unit: StockUnit,
  ) {
    Object.freeze(this);
  }

  static of(value: number, unit: StockUnit): Quantity {
    if (!Number.isFinite(value)) throw new InvalidQuantityError();
    if (value < 0) {
      throw new InvalidQuantityError('A quantidade não pode ser negativa');
    }
    return Quantity.fromThousandths(toFixedPoint(value, PLACES), unit);
  }

  static fromThousandths(thousandths: number, unit: StockUnit): Quantity {
    if (!isStockUnit(unit)) {
      throw new InvalidQuantityError(`Unidade inválida: ${String(unit)}`);
    }
    if (!Number.isInteger(thousandths)) throw new InvalidQuantityError();
    if (thousandths < 0) {
      throw new InvalidQuantityError('A quantidade não pode ser negativa');
    }
    if (thousandths > MAX_THOUSANDTHS) {
      throw new InvalidQuantityError('Quantidade acima do limite');
    }
    return new Quantity(thousandths, unit);
  }

  static zero(unit: StockUnit): Quantity {
    return new Quantity(0, unit);
  }

  /** Quantidade de um item de entrada ou de baixa. */
  static positive(value: number, unit: StockUnit): Quantity {
    return Quantity.of(value, unit).requirePositive();
  }

  get value(): number {
    return this.thousandths / 1000;
  }

  get isZero(): boolean {
    return this.thousandths === 0;
  }

  requirePositive(): Quantity {
    if (this.isZero) {
      throw new InvalidQuantityError('A quantidade deve ser maior que zero');
    }
    return this;
  }

  add(other: Quantity): Quantity {
    this.assertSameUnit(other);
    return Quantity.fromThousandths(
      this.thousandths + other.thousandths,
      this.unit,
    );
  }

  subtract(other: Quantity): Quantity {
    this.assertSameUnit(other);
    return Quantity.fromThousandths(
      this.thousandths - other.thousandths,
      this.unit,
    );
  }

  compare(other: Quantity): number {
    this.assertSameUnit(other);
    return Math.sign(this.thousandths - other.thousandths);
  }

  isGreaterThan(other: Quantity): boolean {
    return this.compare(other) > 0;
  }

  equals(other: Quantity): boolean {
    return this.compare(other) === 0;
  }

  /**
   * Único ponto em que o número passa para outra unidade sem conversão,
   * para preservar o comportamento do legado (decisão 2 do design da 008).
   */
  relabel(unit: StockUnit): Quantity {
    return unit === this.unit ? this : new Quantity(this.thousandths, unit);
  }

  toDecimalString(): string {
    return fromFixedPoint(this.thousandths, PLACES);
  }

  private assertSameUnit(other: Quantity): void {
    if (other.unit !== this.unit) {
      throw new UnitMismatchError(this.unit, other.unit);
    }
  }
}
