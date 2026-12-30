import {
  GetParametersByPathCommand,
  PutParameterCommand,
  type SSMClient,
} from '@aws-sdk/client-ssm';
import { SECRETS_PATH } from '../lib/settings.js';

export const SECRET_NAMES = [
  'DATABASE_URL',
  'DIRECT_DATABASE_URL',
  'JWT_SECRET',
  'AI_API_KEY',
  'VAPID_PRIVATE_KEY',
  'FCM_SERVICE_ACCOUNT',
  'INTERNAL_JOBS_SECRET',
  'OTEL_EXPORTER_OTLP_HEADERS',
  'SENTRY_DSN',
];

type Ssm = Pick<SSMClient, 'send'>;
type Print = (line: string) => void;

export async function setSecret(
  ssm: Ssm,
  name: string,
  raw: string,
  print: Print,
) {
  if (!SECRET_NAMES.includes(name)) {
    throw new Error(`Nome desconhecido. Aceitos: ${SECRET_NAMES.join(', ')}.`);
  }
  const value = raw.replace(/\r?\n$/, '');
  if (!value.trim()) throw new Error('Informe o valor pela entrada padrão.');
  if (name === 'INTERNAL_JOBS_SECRET' && value.length < 32) {
    throw new Error('INTERNAL_JOBS_SECRET precisa de ao menos 32 caracteres.');
  }
  await ssm.send(
    new PutParameterCommand({
      Name: `${SECRETS_PATH}/${name}`,
      Value: value,
      Type: 'SecureString',
      Tier: 'Standard',
      Overwrite: true,
    }),
  );
  print(`${name} gravado.`);
}

async function read(ssm: Ssm, decrypt: boolean) {
  const found = new Map<string, string>();
  let NextToken: string | undefined;
  do {
    const page = await ssm.send(
      new GetParametersByPathCommand({
        Path: SECRETS_PATH,
        WithDecryption: decrypt,
        NextToken,
      }),
    );
    for (const p of page.Parameters ?? []) {
      const name = (p.Name ?? '').slice(SECRETS_PATH.length + 1);
      if (SECRET_NAMES.includes(name)) found.set(name, p.Value ?? '');
    }
    NextToken = page.NextToken;
  } while (NextToken);
  return [...found].sort(([a], [b]) => a.localeCompare(b));
}

export async function listSecrets(ssm: Ssm, print: Print) {
  const names = (await read(ssm, false)).map(([name]) => name);
  print(names.length ? names.join('\n') : 'Nenhum segredo gravado.');
}

/** Copia os segredos para o Render. Nunca apaga variáveis. */
export async function syncSecrets(
  ssm: Ssm,
  {
    apply,
    env,
    print,
    fetcher = fetch,
  }: {
    apply: boolean;
    env: NodeJS.ProcessEnv;
    print: Print;
    fetcher?: typeof fetch;
  },
) {
  const { RENDER_API_KEY: key, RENDER_SERVICE_ID: service } = env;
  if (apply && (!key || !service)) {
    throw new Error('Defina RENDER_API_KEY e RENDER_SERVICE_ID.');
  }
  const secrets = await read(ssm, apply);
  for (const [name, value] of secrets) {
    if (!apply) {
      print(`${name} seria gravado no Render.`);
      continue;
    }
    const res = await fetcher(
      `https://api.render.com/v1/services/${encodeURIComponent(service ?? '')}/env-vars/${name}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ value }),
        signal: AbortSignal.timeout(30_000),
      },
    );
    await res.body?.cancel();
    // O corpo da resposta pode ecoar o valor.
    if (!res.ok)
      throw new Error(`${name}: Render respondeu HTTP ${res.status}.`);
    print(`${name} gravado no Render.`);
  }
  print(
    apply
      ? 'Dispare um deploy no Render para aplicar.'
      : 'Nada foi alterado. Repita com --apply para gravar.',
  );
}
