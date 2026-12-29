import { Module } from '@nestjs/common';
import { PUSH_SUBSCRIPTIONS_READER } from '../../modules/account/push-subscriptions.reader.js';
import { CompatPushSubscriptionsReader } from './push-subscriptions.reader.js';

/** Implementações transitórias de contextos que seguem no legado (ADR-0022). */
@Module({
  providers: [
    {
      provide: PUSH_SUBSCRIPTIONS_READER,
      useClass: CompatPushSubscriptionsReader,
    },
  ],
  exports: [PUSH_SUBSCRIPTIONS_READER],
})
export class CompatModule {}
