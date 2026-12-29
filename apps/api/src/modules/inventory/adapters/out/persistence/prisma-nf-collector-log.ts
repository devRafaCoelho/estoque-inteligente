import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import type {
  NfAttempt,
  NfCollectorLog,
  NfStateStats,
} from '../../../application/ports/nf-collector-log.js';

export class PrismaNfCollectorLog implements NfCollectorLog {
  constructor(private readonly db: TransactionRunner) {}

  async record(attempt: NfAttempt): Promise<void> {
    await this.db.client.nfCollectorLog.create({
      data: {
        ...attempt,
        errorMessage: attempt.errorMessage?.slice(0, 2000) ?? null,
      },
    });
  }

  stats(userId: string, days: number): Promise<NfStateStats[]> {
    return this.db.client.$queryRaw<NfStateStats[]>`
      SELECT state_code::text AS "stateCode",
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE success)::int AS successes,
        COUNT(*) FILTER (WHERE NOT success)::int AS failures
      FROM nf_collector_logs
      WHERE user_id = ${userId}::uuid
        AND created_at >= NOW() - (${days}::int * INTERVAL '1 day')
        AND state_code IS NOT NULL
      GROUP BY state_code
      ORDER BY total DESC, state_code`;
  }
}
