// Publica o painel e os alertas de observability/ no Grafana (ADR-0033).
// Uso: GRAFANA_URL=... GRAFANA_TOKEN=... node tools/publish-observability.mjs
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const FOLDER = 'estoque-inteligente';

export const readJson = (name) =>
  JSON.parse(
    fs.readFileSync(
      new URL(`../observability/${name}.json`, import.meta.url),
      'utf8',
    ),
  );

export function alertGroup(group, datasourceUid, folderUid = FOLDER) {
  return {
    ...group,
    folderUid,
    rules: group.rules.map((rule) => ({
      ...rule,
      folderUID: folderUid,
      ruleGroup: group.title,
      orgID: 1,
      data: rule.data.map((query) =>
        query.datasourceUid === '${DATASOURCE_UID}'
          ? { ...query, datasourceUid }
          : query,
      ),
    })),
  };
}

export async function publish(
  env,
  { fetcher = fetch, log = console.log } = {},
) {
  const base = (env.GRAFANA_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const call = async (method, path, body, allow = []) => {
    const res = await fetcher(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(env.GRAFANA_TOKEN && {
          Authorization: `Bearer ${env.GRAFANA_TOKEN}`,
        }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok && !allow.includes(res.status)) {
      throw new Error(
        `${method} ${path}: HTTP ${res.status} ${await res.text()}`,
      );
    }
    return res.ok ? res.json() : null;
  };

  const sources = await call('GET', '/api/datasources');
  const prometheus = sources.filter((s) => s.type === 'prometheus');
  const source = env.GRAFANA_DATASOURCE_UID
    ? prometheus.find((s) => s.uid === env.GRAFANA_DATASOURCE_UID)
    : (prometheus.find((s) => s.isDefault) ?? prometheus[0]);
  if (!source) throw new Error('Fonte de dados Prometheus não encontrada.');

  if (!(await call('GET', `/api/folders/${FOLDER}`, undefined, [404]))) {
    await call('POST', '/api/folders', {
      uid: FOLDER,
      title: 'Estoque Inteligente',
    });
  }
  const { url } = await call('POST', '/api/dashboards/db', {
    dashboard: readJson('dashboard'),
    folderUid: FOLDER,
    overwrite: true,
  });
  const group = alertGroup(readJson('alerts'), source.uid);
  await call(
    'PUT',
    `/api/v1/provisioning/folder/${FOLDER}/rule-groups/${group.title}`,
    group,
  );
  log(`Painel: ${base}${url}`);
  log(`Alertas publicados: ${group.rules.length}`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await publish(process.env);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
