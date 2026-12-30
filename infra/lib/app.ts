import { fileURLToPath } from 'node:url';
import { App, Tags, Validations, type AppProps } from 'aws-cdk-lib';
import { Code } from 'aws-cdk-lib/aws-lambda';
import { buildSync } from 'esbuild';
import { BudgetStack } from './budget-stack.js';
import { guardrails } from './guardrails.js';
import { JobsStack } from './jobs-stack.js';
import { DEFAULT_API_URL, PREFIX, REGION } from './settings.js';

function bundle(name: string): Code {
  const outdir = fileURLToPath(new URL(`../dist/${name}`, import.meta.url));
  buildSync({
    entryPoints: [
      fileURLToPath(
        new URL(`../functions/${name}.handler.ts`, import.meta.url),
      ),
    ],
    outfile: `${outdir}/index.js`,
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'cjs',
    minify: true,
    // O runtime da Lambda já traz o AWS SDK.
    external: ['@aws-sdk/*'],
    logLevel: 'error',
  });
  return Code.fromAsset(outdir);
}

export function buildApp(
  props: AppProps = {},
  code: (name: string) => Code = bundle,
) {
  const app = new App(props);
  const apiUrl = String(app.node.tryGetContext('apiUrl') ?? DEFAULT_API_URL);
  if (!apiUrl.startsWith('https://')) {
    throw new Error('Contexto apiUrl precisa usar https.');
  }
  // Sem conta fixa, a síntese dispensa credenciais.
  const env = { region: REGION };
  const budget = new BudgetStack(app, 'EstoqueBudget', { env });
  const jobs = new JobsStack(app, 'EstoqueJobs', { env, apiUrl, code });
  jobs.addStackDependency(budget);
  Tags.of(app).add('project', PREFIX);
  Validations.of(app).addPlugins(guardrails);
  return { app, budget, jobs };
}
