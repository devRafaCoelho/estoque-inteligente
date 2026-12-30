import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  TimeZone,
  type StackProps,
} from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import { SnsAction } from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as logs from 'aws-cdk-lib/aws-logs';
import {
  Schedule,
  ScheduleExpression,
  ScheduleTargetInput,
} from 'aws-cdk-lib/aws-scheduler';
import { LambdaInvoke } from 'aws-cdk-lib/aws-scheduler-targets';
import { Topic } from 'aws-cdk-lib/aws-sns';
import { EmailSubscription } from 'aws-cdk-lib/aws-sns-subscriptions';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import type { Construct } from 'constructs';
import {
  alertEmail,
  JOBS_SECRET_PARAMETER,
  MAX_RECEIVES,
  PREFIX,
  QUEUES,
  SCHEDULE,
} from './settings.js';

export interface JobsStackProps extends StackProps {
  apiUrl: string;
  code: (name: 'dispatcher' | 'worker') => lambda.Code;
}

const WORKER_TIMEOUT = Duration.minutes(2);

export class JobsStack extends Stack {
  constructor(scope: Construct, id: string, props: JobsStackProps) {
    super(scope, id, props);

    const deadLetters = (name: string, queueName: string) =>
      new sqs.Queue(this, name, {
        queueName,
        retentionPeriod: Duration.days(14),
        encryption: sqs.QueueEncryption.SQS_MANAGED,
        enforceSSL: true,
      });
    const digestDlq = deadLetters('DigestDlq', QUEUES.digestDlq);
    const scheduleDlq = deadLetters('ScheduleDlq', QUEUES.scheduleDlq);
    const queue = new sqs.Queue(this, 'DigestQueue', {
      queueName: QUEUES.digest,
      // A AWS recomenda seis vezes o prazo da função consumidora.
      visibilityTimeout: Duration.seconds(WORKER_TIMEOUT.toSeconds() * 6),
      retentionPeriod: Duration.days(1),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      deadLetterQueue: { queue: digestDlq, maxReceiveCount: MAX_RECEIVES },
    });

    const secretArn = this.formatArn({
      service: 'ssm',
      resource: 'parameter',
      resourceName: JOBS_SECRET_PARAMETER.slice(1),
    });

    const fn = (
      name: 'dispatcher' | 'worker',
      options: Partial<lambda.FunctionProps> & { timeout: Duration },
    ) => {
      const functionName = `${PREFIX}-${name}`;
      const logGroup = new logs.LogGroup(this, `${name}Logs`, {
        logGroupName: `/aws/lambda/${functionName}`,
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: RemovalPolicy.DESTROY,
      });
      const role = new iam.Role(this, `${name}Role`, {
        assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      });
      role.addToPrincipalPolicy(
        new iam.PolicyStatement({
          actions: ['logs:CreateLogStream', 'logs:PutLogEvents'],
          resources: [logGroup.logGroupArn],
        }),
      );
      role.addToPrincipalPolicy(
        new iam.PolicyStatement({
          actions: ['ssm:GetParameter'],
          resources: [secretArn],
        }),
      );
      return new lambda.Function(this, name, {
        functionName,
        runtime: lambda.Runtime.NODEJS_24_X,
        architecture: lambda.Architecture.ARM_64,
        memorySize: 256,
        handler: 'index.handler',
        code: props.code(name),
        role,
        logGroup,
        ...options,
        environment: {
          API_URL: props.apiUrl,
          SECRET_PARAMETER: JOBS_SECRET_PARAMETER,
          ...options.environment,
        },
      });
    };

    const dispatcher = fn('dispatcher', {
      timeout: Duration.minutes(12),
      environment: { QUEUE_URL: queue.queueUrl },
      retryAttempts: 1,
      maxEventAge: Duration.hours(1),
      deadLetterQueue: scheduleDlq,
    });
    dispatcher.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['sqs:SendMessage'],
        resources: [queue.queueArn],
      }),
    );

    const worker = fn('worker', { timeout: WORKER_TIMEOUT });
    worker.addEventSource(
      new SqsEventSource(queue, {
        batchSize: 1,
        maxConcurrency: 2,
        reportBatchItemFailures: true,
      }),
    );

    new Schedule(this, 'Schedule', {
      scheduleName: `${PREFIX}-jobs`,
      description: 'Monitor de estoque e digest',
      schedule: ScheduleExpression.cron({
        minute: SCHEDULE.minute,
        hour: SCHEDULE.hour,
        timeZone: TimeZone.of(SCHEDULE.zone),
      }),
      target: new LambdaInvoke(dispatcher, {
        input: ScheduleTargetInput.fromText(
          '{"scheduledAt":"<aws.scheduler.scheduled-time>"}',
        ),
        deadLetterQueue: scheduleDlq,
        retryAttempts: 3,
        maxEventAge: Duration.hours(1),
      }),
    });

    const topic = new Topic(this, 'Alerts', { topicName: `${PREFIX}-alerts` });
    topic.addSubscription(new EmailSubscription(alertEmail(this)));
    const visible = (q: sqs.Queue) =>
      q.metricApproximateNumberOfMessagesVisible({
        period: Duration.minutes(5),
        statistic: 'Maximum',
      });
    new cloudwatch.Alarm(this, 'DeadLettersAlarm', {
      alarmName: `${PREFIX}-dead-letters`,
      alarmDescription: 'Há mensagens nas DLQs. Veja infra/README.md.',
      metric: new cloudwatch.MathExpression({
        expression: 'FILL(digest, 0) + FILL(schedule, 0)',
        usingMetrics: {
          digest: visible(digestDlq),
          schedule: visible(scheduleDlq),
        },
        period: Duration.minutes(5),
      }),
      threshold: 0,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    }).addAlarmAction(new SnsAction(topic));

    new CfnOutput(this, 'DigestQueueUrl', { value: queue.queueUrl });
    new CfnOutput(this, 'DigestDlqUrl', { value: digestDlq.queueUrl });
  }
}
