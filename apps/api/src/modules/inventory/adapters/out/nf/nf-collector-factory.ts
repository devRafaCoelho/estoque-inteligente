import type { NfCollector } from '../../../application/ports/nf-collector.js';
import type {
  NfCollectorRegistry,
  NfCoverage,
} from '../../../application/ports/nf-collector-registry.js';
import { NfCollectionError } from '../../../domain/errors.js';
import { MockNfCollector } from './mock-nf-collector.js';

export class NfCollectorFactory implements NfCollectorRegistry {
  private readonly collectors: Map<string, NfCollector>;
  private readonly mock: NfCollector | null;

  constructor(
    collectors: readonly NfCollector[],
    private readonly config: {
      priorityStates: string[];
      mockCollector: boolean;
    },
  ) {
    this.collectors = new Map(collectors.map((c) => [c.info.code, c]));
    this.mock = config.mockCollector ? new MockNfCollector() : null;
  }

  forState(stateCode: string): NfCollector {
    if (this.mock) return this.mock;
    const { priorityStates } = this.config;
    const extra = { stateCode, supported: this.supported() };
    if (!priorityStates.includes(stateCode)) {
      const listed = (
        extra.supported.length ? extra.supported : priorityStates
      ).join(', ');
      throw new NfCollectionError(
        'nf_uf_unsupported',
        `Ainda não lemos o QR de notas de ${stateCode}. Por enquanto: ${listed}. Use a foto da nota.`,
        extra,
      );
    }
    const collector = this.collectors.get(stateCode);
    if (!collector) {
      throw new NfCollectionError(
        'nf_uf_unsupported',
        `UF ${stateCode} ainda sem adapter de QR. Use a foto da nota.`,
        { ...extra, noAdapter: true },
      );
    }
    return collector;
  }

  coverage(): NfCoverage {
    const { priorityStates } = this.config;
    return {
      priorityStates: [...priorityStates],
      supportedStates: this.supported(),
      states: [...this.collectors.values()].map(({ info }) => {
        const enabled = priorityStates.includes(info.code);
        return { ...info, hasAdapter: true, inPriorityList: enabled, enabled };
      }),
    };
  }

  private supported() {
    return this.config.priorityStates.filter((s) => this.collectors.has(s));
  }
}
