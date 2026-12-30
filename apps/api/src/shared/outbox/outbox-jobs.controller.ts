import { Controller, HttpCode, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { InternalJobs } from '../internal-jobs/internal-jobs.js';
import { OutboxDispatcher } from './outbox-dispatcher.js';

const RetryQuerySchema = z.object({ eventId: z.uuid().optional() });

@InternalJobs()
@Controller('internal/jobs')
export class OutboxJobsController {
  constructor(private readonly outbox: OutboxDispatcher) {}

  @Post('outbox-retry')
  @HttpCode(200)
  async retry(
    @Query({ schema: RetryQuerySchema })
    { eventId }: z.infer<typeof RetryQuerySchema>,
  ): Promise<{ requeued: number; events: number }> {
    const requeued = await this.outbox.retryFailed(eventId);
    return { requeued, events: await this.outbox.drain() };
  }
}
