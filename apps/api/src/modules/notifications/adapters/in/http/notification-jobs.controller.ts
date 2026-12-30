import { Controller, HttpCode, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { InternalJobs } from '../../../../../shared/internal-jobs/internal-jobs.js';
import { OutboxDispatcher } from '../../../../../shared/outbox/outbox-dispatcher.js';
import {
  RunNotificationJobs,
  type DigestReport,
  type MonitorReport,
} from '../../../application/use-cases/run-jobs.js';
import type { DigestOutcome } from '../../../application/use-cases/send-digest.js';

@InternalJobs()
@Controller('internal/jobs')
export class NotificationJobsController {
  constructor(
    private readonly jobs: RunNotificationJobs,
    private readonly outbox: OutboxDispatcher,
  ) {}

  @Post('stock-monitor')
  @HttpCode(200)
  async monitor(): Promise<MonitorReport & { events: number }> {
    const events = await this.outbox.drain();
    return { events, ...(await this.jobs.monitor()) };
  }

  @Post('email-digest')
  @HttpCode(200)
  digest(): Promise<DigestReport> {
    return this.jobs.digests();
  }

  @Post('email-digest/recipients')
  @HttpCode(200)
  async recipients(): Promise<{ userIds: string[] }> {
    return { userIds: await this.jobs.digestRecipients() };
  }

  @Post('email-digest/recipients/:userId')
  @HttpCode(200)
  digestFor(
    @Param('userId', { schema: z.uuid() }) userId: string,
  ): Promise<DigestOutcome> {
    return this.jobs.digestFor(userId);
  }
}
