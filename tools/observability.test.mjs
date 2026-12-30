import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { publish, readJson } from './publish-observability.mjs';

const source = fs.readFileSync(
  new URL('../apps/api/src/shared/telemetry/metrics.ts', import.meta.url),
  'utf8',
);
const block = /METRICS = \{([^}]+)\}/.exec(source)[1];
const emitted = [...block.matchAll(/'([\w.]+)'/g)].map((m) =>
  m[1].replaceAll('.', '_'),
);
// Nomes que o Prometheus dá a cada tipo de instrumento.
const series = new Set(
  emitted.flatMap((name) => {
    if (/duration$|lag$/.test(name)) {
      return ['bucket', 'count', 'sum'].map((s) => `${name}_seconds_${s}`);
    }
    return [name.endsWith('_failed') ? name : `${name}_total`];
  }),
);

const dashboard = readJson('dashboard');
const alerts = readJson('alerts');
const promql = [
  ...dashboard.panels
    .filter((p) => p.datasource?.type === 'prometheus')
    .flatMap((p) => p.targets.map((t) => t.expr)),
  ...alerts.rules.map((r) => r.data[0].model.expr),
];
const used = (expr) =>
  expr.replace(/"[^"]*"/g, '').match(/\b(?:estoque|http_server)_\w+/g) ?? [];

test('Grafana files use only metrics emitted by the API [CA-05]', () => {
  assert.ok(emitted.length >= 8);
  for (const expr of promql) {
    const names = used(expr);
    assert.ok(names.length > 0, expr);
    for (const name of names) assert.ok(series.has(name), name);
  }
  const all = promql.flatMap(used);
  for (const name of emitted) {
    assert.ok(
      all.some((s) => s.startsWith(name)),
      `${name} sem painel`,
    );
  }
});

test('alert rules are complete and link to existing panels', () => {
  const panels = new Set(dashboard.panels.map((p) => String(p.id)));
  assert.equal(panels.size, dashboard.panels.length);
  for (const rule of alerts.rules) {
    assert.ok(rule.annotations.summary && rule.annotations.description);
    assert.equal(rule.annotations.__dashboardUid__, dashboard.uid);
    assert.ok(panels.has(rule.annotations.__panelId__));
    assert.ok(rule.data.some((q) => q.refId === rule.condition));
  }
});

test('publishes the dashboard and the rules on the chosen datasource', async () => {
  const calls = [];
  const fetcher = async (url, init) => {
    const path = new URL(url).pathname;
    calls.push({
      path,
      method: init.method,
      body: init.body,
      headers: init.headers,
    });
    if (path === '/api/datasources') {
      return Response.json([
        { type: 'loki', uid: 'l' },
        { type: 'prometheus', uid: 'prom' },
      ]);
    }
    if (init.method === 'GET') return new Response('', { status: 404 });
    return Response.json({ url: '/d/x' });
  };
  await publish(
    { GRAFANA_URL: 'https://g.test/', GRAFANA_TOKEN: 't' },
    { fetcher, log: () => {} },
  );
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path}`),
    [
      'GET /api/datasources',
      'GET /api/folders/estoque-inteligente',
      'POST /api/folders',
      'POST /api/dashboards/db',
      'PUT /api/v1/provisioning/folder/estoque-inteligente/rule-groups/estoque-inteligente',
    ],
  );
  assert.equal(calls[0].headers.Authorization, 'Bearer t');
  assert.equal(
    JSON.parse(calls[4].body).rules[0].data[0].datasourceUid,
    'prom',
  );
  await assert.rejects(
    publish({ GRAFANA_DATASOURCE_UID: 'none' }, { fetcher }),
    /Prometheus/,
  );
});
