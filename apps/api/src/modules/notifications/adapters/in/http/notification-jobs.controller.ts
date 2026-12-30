import { Controller, HttpCode, Post } from '@nestjs/common';
import { InternalJobs } from '../../../../../shared/internal-jobs/internal-jobs.js';
import { OutboxDispatcher } from '../../../../../shared/outbox/outbox-dispatcher.js';
import {
  RunNotificationJobs,
  type DigestReport,
  type MonitorReport,
} from '../../../application/use-cases/run-jobs.js';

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
}
