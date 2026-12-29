import type { NfCollector, NfCollectorInfo } from './nf-collector.js';

export interface NfCoverage {
  priorityStates: string[];
  supportedStates: string[];
  states: (NfCollectorInfo & {
    hasAdapter: boolean;
    inPriorityList: boolean;
    enabled: boolean;
  })[];
}

export interface NfCollectorRegistry {
  /** Lança `NfCollectionError` quando a UF não tem leitura. */
  forState(stateCode: string): NfCollector;
  coverage(): NfCoverage;
}
export const NF_COLLECTOR_REGISTRY = Symbol('NF_COLLECTOR_REGISTRY');
