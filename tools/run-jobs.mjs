// Acorda a API e dispara os jobs internos agendados (ADR-0030).
// Uso: API_URL=https://... node tools/run-jobs.mjs
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const JOBS = ['stock-monitor', 'email-digest'];
const AUDIENCE = 'estoque-inteligente-jobs';

/** Segredo compartilhado ou token OIDC do GitHub Actions. */
export async function credential(env, fetcher = fetch) {
  if (env.INTERNAL_JOBS_SECRET) return env.INTERNAL_JOBS_SECRET;
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url } = env;
  const { ACTIONS_ID_TOKEN_REQUEST_TOKEN: token } = env;
  if (!url || !token) {
    throw new Error('Sem INTERNAL_JOBS_SECRET nem permissão id-token: write.');
  }
  const target = new URL(url);
  target.searchParams.set('audience', AUDIENCE);
  const res = await fetcher(target, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Token OIDC indisponível (${res.status}).`);
  return (await res.json()).value;
}

async function wakeUp(base, { fetcher, wait, attempts }) {
  for (let i = 1; i <= attempts; i += 1) {
    const res = await fetcher(`${base}/health`, {
      signal: AbortSignal.timeout(60_000),
    }).catch(() => undefined);
    if (res?.ok) return;
    if (i < attempts) await wait(10_000);
  }
  throw new Error('A API não respondeu em /health.');
}

/** Jobs agendados ou, sob demanda, o reprocessamento do outbox. */
export function jobsFor({ JOB, EVENT_ID }) {
  if (!JOB || JOB === 'scheduled') return JOBS;
  if (JOB !== 'outbox-retry') throw new Error(`Job desconhecido: ${JOB}.`);
  return [EVENT_ID ? `${JOB}?eventId=${encodeURIComponent(EVENT_ID)}` : JOB];
}

/** Roda todos os jobs, mesmo se um falhar, e devolve se tudo deu certo. */
export async function runJobs(
  env,
  { fetcher = fetch, wait = sleep, attempts = 5, log = console.log } = {},
) {
  if (!env.API_URL) throw new Error('Informe API_URL.');
  const jobs = jobsFor(env);
  const base = env.API_URL.replace(/\/+$/, '');
  await wakeUp(base, { fetcher, wait, attempts });

  let ok = true;
  for (const job of jobs) {
    try {
      // O token OIDC dura poucos minutos.
      const token = await credential(env, fetcher);
      const res = await fetcher(`${base}/internal/jobs/${job}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(240_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const report = await res.json();
      log(`${job}: ${JSON.stringify(report)}`);
      if (report.failed > 0) ok = false;
    } catch (error) {
      ok = false;
      log(`${job}: falhou (${error.message})`);
    }
  }
  return ok;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = (await runJobs(process.env)) ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
