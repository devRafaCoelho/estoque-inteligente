import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (name) =>
  readFileSync(
    new URL(`../labs/kubernetes/${name}`, import.meta.url),
    'utf8',
  ).replace(/\r\n/g, '\n');
const api = read('api.yaml');
const postgres = read('postgres.yaml');
const kinds = (text) => [...text.matchAll(/^kind: (\w+)$/gm)].map((m) => m[1]);

test('lab manifests declare the expected objects [CA-02]', () => {
  assert.deepEqual(kinds(api), ['ConfigMap', 'Deployment', 'Service']);
  assert.deepEqual(kinds(postgres), ['Deployment', 'Service']);
  for (const probe of ['startupProbe', 'readinessProbe', 'livenessProbe']) {
    assert.match(
      api,
      new RegExp(`${probe}:\\n\\s+httpGet:\\n\\s+path: /health`),
    );
  }
});

test('lab manifests keep secrets out of the repository [CA-02]', () => {
  for (const text of [api, postgres]) {
    assert.doesNotMatch(text, /postgres(ql)?:\/\//);
    assert.doesNotMatch(text, /^kind: Secret$/m);
  }
  for (const key of ['DATABASE_URL', 'JWT_SECRET']) {
    assert.match(
      api,
      new RegExp(`name: ${key}\\n\\s+valueFrom:\\n\\s+secretKeyRef:`),
    );
  }
});
