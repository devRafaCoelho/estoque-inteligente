import { PrismaPg } from '@prisma/adapter-pg';
import { activeTraceIds, traced } from './tracing.js';

const OPERATIONS = new Set([
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'WITH',
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
]);

const TABLE = String.raw`(?:"?public"?\.)?"?([a-z_][a-z0-9_]*)"?(?![\w"(])`;
const TARGETS: Record<string, RegExp> = {
  INSERT: new RegExp(String.raw`\bINTO\s+${TABLE}`, 'i'),
  UPDATE: new RegExp(String.raw`\bUPDATE\s+${TABLE}`, 'i'),
};
const SOURCE = new RegExp(
  String.raw`(?<!(?:EPOCH|YEAR|MONTH|DAY)\s+)\bFROM\s+${TABLE}`,
  'gi',
);

/** Operação e tabela de um comando, sem nenhum valor. */
export function describeSql(sql: string): {
  operation: string;
  table?: string;
} {
  const word = /^\s*([a-z]+)/i.exec(sql)?.[1]?.toUpperCase() ?? '';
  const operation = OPERATIONS.has(word) ? word : 'OTHER';
  if (!['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'WITH'].includes(operation)) {
    return { operation };
  }
  const target = TARGETS[operation];
  const table = target
    ? target.exec(sql)?.[1]
    : [...sql.matchAll(SOURCE)].map((m) => m[1]).find(Boolean);
  return table ? { operation, table: table.toLowerCase() } : { operation };
}

function failureCode(error: unknown): string {
  const cause: unknown =
    typeof error === 'object' && error !== null
      ? Reflect.get(error, 'cause')
      : undefined;
  const kind: unknown =
    typeof cause === 'object' && cause !== null
      ? Reflect.get(cause, 'kind')
      : undefined;
  return typeof kind === 'string' ? kind : 'db_error';
}

interface Queryable {
  queryRaw(query: { sql: string }): Promise<unknown>;
  executeRaw(query: { sql: string }): Promise<unknown>;
}

function measure<Q extends { sql: string }, R>(
  run: (query: Q) => Promise<R>,
): (query: Q) => Promise<R> {
  return (query) => {
    if (!activeTraceIds()) return run(query);
    const { operation, table } = describeSql(query.sql);
    return traced(
      `db.${operation.toLowerCase()}${table ? ` ${table}` : ''}`,
      {
        type: 'client',
        attributes: {
          'db.system.name': 'postgresql',
          'db.operation.name': operation,
          ...(table && { 'db.collection.name': table }),
        },
        failure: failureCode,
      },
      () => run(query),
    );
  };
}

function instrument<T extends Queryable>(target: T): T {
  target.queryRaw = measure(target.queryRaw.bind(target));
  target.executeRaw = measure(target.executeRaw.bind(target));
  return target;
}

/** Driver do Postgres que abre um span por comando. */
export class TracedPrismaPg extends PrismaPg {
  override async connect() {
    const adapter = instrument(await super.connect());
    const start = adapter.startTransaction.bind(adapter);
    adapter.startTransaction = async (level) => instrument(await start(level));
    return adapter;
  }
}
