const MAX_LENGTH = 300;

/** Erros cuja mensagem costuma repetir valores recebidos. */
const OPAQUE =
  /^(Prisma|DriverAdapter|DatabaseError|SyntaxError|ZodError|\$ZodError|error$)/;

const RULES: [RegExp, string][] = [
  [/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[url]'],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]'],
  [/\b(Bearer|Basic)\s+\S+/gi, '$1 [token]'],
  [
    /\b(password|senha|token|secret|key|authorization)\s*[=:]\s*\S+/gi,
    '$1=[oculto]',
  ],
  [/"[^"]*"|'[^']*'|`[^`]*`/g, '[texto]'],
  [
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
    '[id]',
  ],
  [/\b(?=[\w.-]*\d)[\w.-]{24,}/g, '[token]'],
  [/\d[\d.\-/ ]{4,}\d/g, '[numero]'],
];

/** Remove de um texto o que parece dado pessoal ou segredo. */
export function scrub(text: string): string {
  return RULES.reduce(
    (clean, [pattern, replacement]) => clean.replace(pattern, replacement),
    text.slice(0, 2_000),
  ).slice(0, MAX_LENGTH);
}

export function safeErrorName(error: unknown): string {
  if (!(error instanceof Error)) return 'UnknownError';
  const name = error.constructor.name || error.name;
  return /^[\w$]{1,80}$/.test(name) ? name : 'Error';
}

/** Mensagem que pode sair da API. */
export function safeErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Valor lançado sem ser um erro';
  if (OPAQUE.test(safeErrorName(error)) || OPAQUE.test(error.name)) {
    return 'Mensagem omitida';
  }
  return scrub(error.message);
}
