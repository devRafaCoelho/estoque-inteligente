/** Produto candidato ao casamento com um item lido. */
export interface MatchCandidate {
  readonly id: string;
  readonly name: string;
  readonly aliases: readonly string[];
}

/** Critérios da última etapa, por semelhança de trigramas. */
export const MIN_SIMILARITY = 0.6;
const MIN_SIMILARITY_LENGTH = 4;

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Remove quantidade, unidade e palavras de ligação do nome. */
function stripNoise(name: string): string {
  return normalizeName(name)
    .replace(
      /(?:^|\s)\d+(?:[.,]\d+)?\s*(?:quilos?|kilos?|kg|gramas?|gr|g|mililitros?|ml|litros?|litro|lt|l|unidades?|und|un|u|pacotes?|pct|pack|latas?|garrafas?|caixas?)?\b/gi,
      ' ',
    )
    .replace(
      /\b(de|do|da|dos|das|em|dei|dar|baixa|baixar|baixe|usei|consumi)\b/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function score(itemKey: string, candidate: string): number {
  if (!itemKey || !candidate) return 0;
  if (candidate === itemKey) return 1000 + candidate.length;
  if (candidate.includes(itemKey) || itemKey.includes(candidate)) {
    return 500 + Math.min(candidate.length, itemKey.length);
  }
  const tokens = itemKey.split(' ').filter((t) => t.length >= 2);
  if (!tokens.length) return 0;
  const hits = tokens.filter((t) => candidate.includes(t));
  if (!hits.length) return 0;
  if (!hits.some((t) => t.length >= 4) && hits.length / tokens.length < 0.6) {
    return 0;
  }
  return 100 + hits.length * 20 + candidate.length;
}

/**
 * Prepara os candidatos uma vez e devolve a função que escolhe o produto:
 * nome idêntico, depois apelido idêntico, depois semelhança parcial.
 */
export function createMatcher<T extends MatchCandidate>(
  candidates: readonly T[],
): (itemName: string) => T | null {
  const byName = new Map<string, T>();
  const byAlias = new Map<string, T>();
  const indexed = candidates.map((candidate) => {
    const name = normalizeName(candidate.name);
    const aliases = candidate.aliases.map(normalizeName);
    byName.set(name, candidate);
    for (const alias of aliases) byAlias.set(alias, candidate);
    return { candidate, keys: [name, ...aliases] };
  });

  return (itemName) => {
    const key = normalizeName(itemName);
    const clean = stripNoise(itemName);
    const exact =
      byName.get(key) ||
      byName.get(clean) ||
      byAlias.get(key) ||
      byAlias.get(clean);
    if (exact) return exact;

    let best: T | null = null;
    let bestScore = 0;
    for (const { candidate, keys } of indexed) {
      for (const other of keys) {
        const value = Math.max(score(key, other), score(clean, other));
        if (value > bestScore) {
          bestScore = value;
          best = candidate;
        }
      }
    }
    return best;
  };
}

export const canMatchBySimilarity = (itemName: string) =>
  normalizeName(itemName).length >= MIN_SIMILARITY_LENGTH;
