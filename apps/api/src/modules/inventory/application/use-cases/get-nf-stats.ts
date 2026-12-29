import type {
  NfCollectorLog,
  NfStateStats,
} from '../ports/nf-collector-log.js';

export class GetNfStats {
  constructor(private readonly attempts: NfCollectorLog) {}

  execute(userId: string, days: number): Promise<NfStateStats[]> {
    return this.attempts.stats(userId, days);
  }
}
