import { Match, Template } from 'aws-cdk-lib/assertions';
import { Code } from 'aws-cdk-lib/aws-lambda';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../lib/app.js';
import { inspect } from '../lib/guardrails.js';

const { app, budget, jobs } = buildApp({}, () =>
  Code.fromInline('exports.handler = 1'),
);
const template = Template.fromStack(jobs);

describe('stacks', () => {
  it('creates a US$ 1 budget with actual and forecast alerts [CA-01]', () => {
    Template.fromStack(budget).hasResourceProperties('AWS::Budgets::Budget', {
      Budget: { BudgetLimit: { Amount: 1, Unit: 'USD' }, TimeUnit: 'MONTHLY' },
      NotificationsWithSubscribers: ['ACTUAL', 'FORECASTED'].map((type) =>
        Match.objectLike({
          Notification: Match.objectLike({ NotificationType: type }),
        }),
      ),
    });
    expect(jobs.dependencies).toContain(budget);
    expect(jobs.region).toBe('us-east-1');
    app.synth();
  });

  it('schedules the jobs and gives each function its own role [CA-01]', () => {
    template.hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: 'cron(20 9,18 * * ? *)',
      ScheduleExpressionTimezone: 'America/Sao_Paulo',
    });
    const roles = Object.values(
      template.findResources('AWS::Lambda::Function'),
    ).map((f) => JSON.stringify(f.Properties.Role));
    expect(new Set(roles).size).toBe(2);
    expect(inspect(template.toJSON())).toEqual([]);
  });

  it('wires the digest queue with a DLQ and an alarm', () => {
    template.hasResourceProperties('AWS::SQS::Queue', {
      RedrivePolicy: Match.objectLike({ maxReceiveCount: 3 }),
      VisibilityTimeout: 720,
    });
    template.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      BatchSize: 1,
      FunctionResponseTypes: ['ReportBatchItemFailures'],
      ScalingConfig: { MaximumConcurrency: 2 },
    });
    template.resourceCountIs('AWS::CloudWatch::Alarm', 1);
    template.resourcePropertiesCountIs(
      'AWS::Logs::LogGroup',
      { RetentionInDays: 7 },
      2,
    );
  });

  it('rejects a plain HTTP API', () => {
    expect(() => buildApp({ context: { apiUrl: 'http://x' } })).toThrow(
      /https/,
    );
  });
});
