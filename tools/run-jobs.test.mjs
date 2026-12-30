import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { JOBS, jobsFor, runJobs } from './run-jobs.mjs';

const env = {
  API_URL: 'https://api.test/',
  ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc.test/token?x=1',
  ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'req',
};

function fakeApi({ coldStarts = 0, failJob } = {}) {
  const calls = [];
  const fetcher = async (input, init = {}) => {
    const url = new URL(input);
    if (url.host === 'oidc.test') {
      assert.equal(
        url.searchParams.get('audience'),
        'estoque-inteligente-jobs',
      );
      return Response.json({ value: 'oidc' });
    }
    if (url.pathname === '/health') {
      return new Response('', { status: coldStarts-- > 0 ? 503 : 200 });
    }
    calls.push([url.pathname, init.headers.Authorization]);
    return url.pathname.endsWith(failJob ?? '#')
      ? new Response('', { status: 500 })
      : Response.json({ users: 1, failed: 0 });
  };
  return { calls, deps: { fetcher, wait: async () => {}, log: () => {} } };
}

test('wakes the API and runs both jobs [CA-11]', async () => {
  const api = fakeApi({ coldStarts: 2 });
  assert.equal(await runJobs(env, api.deps), true);
  assert.deepEqual(api.calls, [
    ['/internal/jobs/stock-monitor', 'Bearer oidc'],
    ['/internal/jobs/email-digest', 'Bearer oidc'],
  ]);
});

test('prefers the secret and continues after a failure', async () => {
  const api = fakeApi({ failJob: 'stock-monitor' });
  const withSecret = { API_URL: env.API_URL, INTERNAL_JOBS_SECRET: 's' };
  assert.equal(await runJobs(withSecret, api.deps), false);
  assert.deepEqual(api.calls[1], ['/internal/jobs/email-digest', 'Bearer s']);
});

test('gives up when the API stays down', async () => {
  const api = fakeApi({ coldStarts: 10 });
  await assert.rejects(runJobs(env, api.deps), /health/);
});

test('the workflow schedules the runner with OIDC permission [CA-11]', () => {
  const yml = fs.readFileSync(
    new URL('../.github/workflows/jobs.yml', import.meta.url),
    'utf8',
  );
  assert.match(yml, /cron: '20 12,21 \* \* \*'/);
  assert.match(yml, /id-token: write/);
  assert.match(yml, /node tools\/run-jobs\.mjs/);
});

test('retries the outbox only on demand', async () => {
  const api = fakeApi();
  assert.equal(await runJobs({ ...env, JOB: 'outbox-retry' }, api.deps), true);
  assert.deepEqual(api.calls, [['/internal/jobs/outbox-retry', 'Bearer oidc']]);
  assert.deepEqual(jobsFor({ JOB: 'outbox-retry', EVENT_ID: 'a&b' }), [
    'outbox-retry?eventId=a%26b',
  ]);
  assert.deepEqual(jobsFor({ JOB: '' }), JOBS);
  await assert.rejects(runJobs({ ...env, JOB: 'x' }, api.deps), /desconhecido/);
});

test('the schedule yields to AWS only when configured [CA-05]', () => {
  const yml = fs.readFileSync(
    new URL('../.github/workflows/jobs.yml', import.meta.url),
    'utf8',
  );
  assert.match(
    yml,
    /github\.event_name != 'schedule' \|\| vars\.JOBS_SCHEDULER != 'aws'/,
  );
});
