import fs from 'node:fs';
import { parseConfig, parseDatabaseUrl, type AppConfig } from './config.js';

/** Único ponto de leitura do ambiente. Variáveis já definidas têm precedência sobre o `.env`. */
export function loadConfig(): AppConfig {
  if (fs.existsSync('.env')) process.loadEnvFile('.env');
  return parseConfig(process.env);
}

/** Para scripts de banco, que não precisam das demais variáveis da API. */
export function loadDatabaseUrl(): string {
  if (fs.existsSync('.env')) process.loadEnvFile('.env');
  return parseDatabaseUrl(process.env);
}
