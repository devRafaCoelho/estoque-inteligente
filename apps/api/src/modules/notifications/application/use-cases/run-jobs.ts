import {
  reasonOf,
  type NotificationsLogger,
} from '../ports/notifications-logger.js';
import type { Recipients } from '../ports/recipients.js';
import type { EvaluateAlerts } from './evaluate-alerts.js';
import type { DigestOutcome, SendDigest } from './send-digest.js';

export interface MonitorReport {
  users: number;
  created: number;
  failed: number;
}

export interface DigestReport {
  users: number;
  sent: number;
  failed: number;
}

/** Executa em sequência para todas as contas; uma falha não para as demais. */
export class RunNotificationJobs {
  constructor(
    private readonly recipients: Recipients,
    private readonly alerts: EvaluateAlerts,
    private readonly digest: SendDigest,
    private readonly logger: NotificationsLogger,
  ) {}

  async monitor(): Promise<MonitorReport> {
    const ids = await this.recipients.activeIds();
    const report = { users: ids.length, created: 0, failed: 0 };
    for (const userId of ids) {
      try {
        report.created += await this.alerts.execute(userId);
      } catch (error) {
        report.failed += 1;
        this.logger.evaluationFailed({ userId, reason: reasonOf(error) });
      }
    }
    this.logger.jobFinished({ job: 'stock-monitor', ...report });
    return report;
  }

  async digests(): Promise<DigestReport> {
    const ids = await this.recipients.digestIds();
    const report = { users: ids.length, sent: 0, failed: 0 };
    for (const userId of ids) {
      try {
        if ((await this.digest.execute(userId)).sent) report.sent += 1;
      } catch (error) {
        report.failed += 1;
        this.logger.deliveryFailed({ userId, reason: reasonOf(error) });
      }
    }
    this.logger.jobFinished({ job: 'email-digest', ...report });
    return report;
  }

  digestRecipients(): Promise<string[]> {
    return this.recipients.digestIds();
  }

  /** Digest de uma pessoa; a falha sobe para a fila tentar de novo. */
  async digestFor(userId: string): Promise<DigestOutcome> {
    try {
      return await this.digest.execute(userId);
    } catch (error) {
      this.logger.deliveryFailed({ userId, reason: reasonOf(error) });
      throw error;
    }
  }
}
