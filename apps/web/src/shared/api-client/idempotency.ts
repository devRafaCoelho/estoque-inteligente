/** `crypto.randomUUID` só existe em contexto seguro. */
export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Devolve a mesma chave enquanto operação e conteúdo forem iguais, para que
 * repetir após uma falha de rede recupere a resposta original.
 */
export function createIdempotencyKeys(generate: () => string = newId) {
  const keys = new Map<string, { content: string; key: string }>();
  return {
    keyFor(operation: string, body: unknown): string {
      const content = JSON.stringify(body);
      const current = keys.get(operation);
      if (current?.content === content) return current.key;
      const key = generate();
      keys.set(operation, { content, key });
      return key;
    },
  };
}

export const idempotencyKeys = createIdempotencyKeys();
