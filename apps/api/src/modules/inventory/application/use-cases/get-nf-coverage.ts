import type {
  NfCollectorRegistry,
  NfCoverage,
} from '../ports/nf-collector-registry.js';

export class GetNfCoverage {
  constructor(private readonly registry: NfCollectorRegistry) {}

  execute(): NfCoverage {
    return this.registry.coverage();
  }
}
