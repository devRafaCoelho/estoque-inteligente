import fs from 'node:fs';

/** Resposta gravada da antiga API legada. */
export const legacyFixture = <T = unknown>(name: string): T =>
  JSON.parse(
    fs.readFileSync(
      new URL(`./fixtures/legacy/${name}.json`, import.meta.url),
      'utf8',
    ),
  ) as T;

/** Troca ids e datas, que mudam a cada execução. */
export const masked = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value)
      .replace(/"[0-9a-f]{8}-[0-9a-f-]{27}"/g, '"<id>"')
      .replace(/"\d{4}-\d\d-\d\dT[^"]+"/g, '"<date>"'),
  );
