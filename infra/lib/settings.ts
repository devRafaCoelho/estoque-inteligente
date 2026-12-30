import { CfnParameter, type Stack } from 'aws-cdk-lib';

/** Informado no deploy com `--parameters AlertEmail=...`. */
export const alertEmail = (stack: Stack) =>
  new CfnParameter(stack, 'AlertEmail', {
    type: 'String',
    description: 'E-mail que recebe os alarmes',
    allowedPattern: '[^@\\s]+@[^@\\s]+\\.[^@\\s]+',
  }).valueAsString;

export const REGION = 'us-east-1';
export const PREFIX = 'estoque-inteligente';
export const DEFAULT_API_URL =
  'https://estoque-inteligente-service-api.onrender.com';

export const SECRETS_PATH = `/${PREFIX}/prod`;
export const JOBS_SECRET_PARAMETER = `${SECRETS_PATH}/INTERNAL_JOBS_SECRET`;

export const QUEUES = {
  digest: `${PREFIX}-digest`,
  digestDlq: `${PREFIX}-digest-dlq`,
  scheduleDlq: `${PREFIX}-schedule-dlq`,
};

export const MAX_RECEIVES = 3;
/** Mesmos horários do workflow do GitHub (ADR-0030). */
export const SCHEDULE = {
  minute: '20',
  hour: '9,18',
  zone: 'America/Sao_Paulo',
};
