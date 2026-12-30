import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { requireEnv } from './shared.js';

const CACHE_MS = 5 * 60 * 1000;

/** Lê o segredo do SSM em tempo de execução, com cache curto. */
export function ssmSecret(client = new SSMClient({})): () => Promise<string> {
  let cached: { value: string; until: number } | undefined;
  return async () => {
    if (cached && cached.until > Date.now()) return cached.value;
    const { Parameter } = await client.send(
      new GetParameterCommand({
        Name: requireEnv('SECRET_PARAMETER'),
        WithDecryption: true,
      }),
    );
    if (!Parameter?.Value) throw new Error('Segredo dos jobs vazio.');
    cached = { value: Parameter.Value, until: Date.now() + CACHE_MS };
    return cached.value;
  };
}
