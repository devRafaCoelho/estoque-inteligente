import type { NfCollector } from '../../../application/ports/nf-collector.js';
import { BaNfCollector } from './ba-nf-collector.js';
import { MgNfCollector } from './mg-nf-collector.js';
import type { FetchLike } from './portal-client.js';
import { PrNfCollector } from './pr-nf-collector.js';
import { RjNfCollector } from './rj-nf-collector.js';
import { SpNfCollector } from './sp-nf-collector.js';

/** Uma UF nova entra com um adapter e uma linha aqui. */
export const portalCollectors = (fetcher?: FetchLike): NfCollector[] => [
  new SpNfCollector(fetcher),
  new MgNfCollector(fetcher),
  new BaNfCollector(fetcher),
  new RjNfCollector(fetcher),
  new PrNfCollector(fetcher),
];
