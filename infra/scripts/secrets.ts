import { text } from 'node:stream/consumers';
import { SSMClient } from '@aws-sdk/client-ssm';
import { REGION } from '../lib/settings.js';
import { listSecrets, setSecret, syncSecrets } from './secrets-core.js';

const [command, arg] = process.argv.slice(2);
const ssm = new SSMClient({ region: REGION });
const print = (line: string) => console.log(line);

try {
  if (command === 'set' && arg) {
    if (process.stdin.isTTY)
      throw new Error('Envie o valor pela entrada padrão.');
    await setSecret(ssm, arg, await text(process.stdin), print);
  } else if (command === 'list') {
    await listSecrets(ssm, print);
  } else if (command === 'sync') {
    await syncSecrets(ssm, {
      apply: arg === '--apply',
      env: process.env,
      print,
    });
  } else {
    throw new Error('Uso: secrets set <NOME> | list | sync [--apply]');
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
