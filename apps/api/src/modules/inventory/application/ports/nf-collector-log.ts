export interface NfAttempt {
  userId: string;
  stateCode: string;
  accessKey: string;
  sourceUrl?: string | null;
  success: boolean;
  errorMessage?: string | null;
  metadata: Record<string, string | number>;
}

export interface NfStateStats {
  stateCode: string;
  total: number;
  successes: number;
  failures: number;
}

export interface NfCollectorLog {
  record(attempt: NfAttempt): Promise<void>;
  /** Resumo por UF das tentativas da própria pessoa. */
  stats(userId: string, days: number): Promise<NfStateStats[]>;
}
export const NF_COLLECTOR_LOG = Symbol('NF_COLLECTOR_LOG');
