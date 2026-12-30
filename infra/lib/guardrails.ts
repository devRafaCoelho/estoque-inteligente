import fs from 'node:fs';
import type {
  IPolicyValidationContext,
  IPolicyValidationPlugin,
  PolicyValidationPluginReport,
} from 'aws-cdk-lib';

/** Únicos tipos aceitos (ADR-0012, ADR-0034). */
export const ALLOWED_TYPES = new Set([
  'AWS::Budgets::Budget',
  'AWS::CloudWatch::Alarm',
  'AWS::IAM::Policy',
  'AWS::IAM::Role',
  'AWS::Lambda::EventInvokeConfig',
  'AWS::Lambda::EventSourceMapping',
  'AWS::Lambda::Function',
  'AWS::Logs::LogGroup',
  'AWS::Scheduler::Schedule',
  'AWS::SNS::Subscription',
  'AWS::SNS::Topic',
  'AWS::SQS::Queue',
  'AWS::SQS::QueuePolicy',
  'AWS::SSM::Parameter',
]);

interface Statement {
  Effect?: string;
  Action?: string | string[];
  Resource?: unknown;
  NotAction?: unknown;
  NotResource?: unknown;
}
interface PolicyDocument {
  Statement?: Statement | Statement[];
}
interface Resource {
  Type: string;
  Properties?: {
    VpcConfig?: unknown;
    RetentionInDays?: number;
    RedrivePolicy?: { deadLetterTargetArn?: unknown; maxReceiveCount?: number };
    PolicyDocument?: PolicyDocument;
    Policies?: { PolicyDocument?: PolicyDocument }[];
    ManagedPolicyArns?: unknown[];
    Tier?: string;
  };
}
export interface CfnTemplate {
  Resources?: Record<string, Resource>;
}
export interface Violation {
  resource: string;
  rule: string;
}

const list = <T>(value: T | T[] | undefined): T[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

function broad(doc: PolicyDocument | undefined): boolean {
  return list(doc?.Statement).some(
    (s) =>
      s.Effect === 'Allow' &&
      (s.NotAction !== undefined ||
        s.NotResource !== undefined ||
        list(s.Action).some((a) => a.includes('*')) ||
        list(s.Resource).includes('*')),
  );
}

export function inspect(template: CfnTemplate): Violation[] {
  const resources = Object.entries(template.Resources ?? {});
  const violations: Violation[] = [];
  const targets = new Set(
    resources.map(([, r]) =>
      JSON.stringify(r.Properties?.RedrivePolicy?.deadLetterTargetArn),
    ),
  );
  // Filas usadas como destino de falha de Lambda ou agendamento.
  const text = JSON.stringify(
    resources
      .filter(([, r]) => /^AWS::(Lambda|Scheduler)/.test(r.Type))
      .map(([, r]) => r.Properties),
  );

  for (const [id, { Type, Properties: p = {} }] of resources) {
    const fail = (rule: string) => violations.push({ resource: id, rule });
    if (!ALLOWED_TYPES.has(Type)) fail(`Tipo não permitido: ${Type}`);
    if (Type === 'AWS::Lambda::Function' && p.VpcConfig) {
      fail('Lambda dentro de VPC');
    }
    if (Type === 'AWS::Logs::LogGroup' && p.RetentionInDays !== 7) {
      fail('Log sem retenção de 7 dias');
    }
    if (
      Type === 'AWS::SSM::Parameter' &&
      (p.Tier ?? 'Standard') !== 'Standard'
    ) {
      fail('Parâmetro SSM fora do nível padrão');
    }
    if (Type === 'AWS::SQS::Queue') {
      const ref = JSON.stringify({ 'Fn::GetAtt': [id, 'Arn'] });
      const isDlq =
        targets.has(ref) ||
        new RegExp(`"(TargetArn|Arn)":${escape(ref)}`).test(text);
      if (!isDlq && !p.RedrivePolicy?.maxReceiveCount) {
        fail('Fila sem DLQ ou maxReceiveCount');
      }
    }
    if (Type === 'AWS::IAM::Role' && p.ManagedPolicyArns?.length) {
      fail('Política gerenciada; use uma política própria');
    }
    if (
      broad(p.PolicyDocument) ||
      p.Policies?.some((policy) => broad(policy.PolicyDocument))
    ) {
      fail('Permissão ampla demais');
    }
  }
  return violations;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const guardrails: IPolicyValidationPlugin = {
  name: 'estoque-guardrails',
  validate({
    templatePaths,
  }: IPolicyValidationContext): PolicyValidationPluginReport {
    const violations = templatePaths.flatMap((templatePath) =>
      inspect(
        JSON.parse(fs.readFileSync(templatePath, 'utf8')) as CfnTemplate,
      ).map(({ resource, rule }) => ({
        ruleName: 'zero-cost',
        description: rule,
        violatingResources: [
          { resourceLogicalId: resource, templatePath, locations: [] },
        ],
      })),
    );
    return { success: violations.length === 0, violations };
  },
};
