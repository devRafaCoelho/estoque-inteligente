import { App, CfnResource, Stack, Validations } from 'aws-cdk-lib';
import { describe, expect, it } from 'vitest';
import { guardrails, inspect } from '../lib/guardrails.js';

const rules = (Type: string, Properties: object = {}) =>
  inspect({ Resources: { R: { Type, Properties } } }).map((v) => v.rule);
const policy = (s: object) =>
  rules('AWS::IAM::Policy', {
    PolicyDocument: { Statement: [{ Effect: 'Allow', ...s }] },
  });

describe('guardrails', () => {
  it('fails synthesis for a forbidden resource [CA-02]', () => {
    const app = new App();
    const jobs = new Stack(app, 'S');
    Validations.of(app).addPlugins(guardrails);
    new CfnResource(jobs, 'Nat', { type: 'AWS::EC2::NatGateway' });
    expect(() => app.synth()).toThrow(/NatGateway|validation/i);
  });

  it('rejects forbidden types and unsafe settings [CA-02]', () => {
    for (const type of [
      'AWS::SecretsManager::Secret',
      'AWS::KMS::Key',
      'AWS::RDS::DBInstance',
    ]) {
      expect(rules(type)).toHaveLength(1);
    }
    expect(rules('AWS::Lambda::Function', { VpcConfig: {} })).toHaveLength(1);
    expect(rules('AWS::Logs::LogGroup')).toHaveLength(1);
    expect(rules('AWS::SQS::Queue')).toHaveLength(1);
    expect(rules('AWS::IAM::Role', { ManagedPolicyArns: ['x'] })).toHaveLength(
      1,
    );
    expect(rules('AWS::SSM::Parameter', { Tier: 'Advanced' })).toHaveLength(1);
    expect(policy({ Action: 'sqs:*', Resource: 'arn' })).toHaveLength(1);
    expect(policy({ Action: 'sqs:SendMessage', Resource: '*' })).toHaveLength(
      1,
    );
    expect(policy({ Action: 'sqs:SendMessage', Resource: 'arn' })).toEqual([]);
  });
});
