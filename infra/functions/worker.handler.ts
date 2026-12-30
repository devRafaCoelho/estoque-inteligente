import { ssmSecret } from './aws.js';
import { createJobsApi, log, requireEnv } from './shared.js';
import { work, type QueueEvent } from './work.js';

const api = createJobsApi({
  baseUrl: requireEnv('API_URL'),
  secret: ssmSecret(),
  // Abaixo do prazo da função, para a falha voltar como item do lote.
  timeoutMs: 100_000,
});

export const handler = (event: QueueEvent) => work(event, { api, log });
