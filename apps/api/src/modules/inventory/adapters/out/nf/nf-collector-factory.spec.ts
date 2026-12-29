import { describe, expect, it } from 'vitest';
import { MockNfCollector } from './mock-nf-collector.js';
import { NfCollectorFactory } from './nf-collector-factory.js';
import { portalCollectors } from './nf-collectors.js';

const all = ['SP', 'MG', 'BA', 'RJ', 'PR'];
const factory = (priorityStates = all, mockCollector = false) =>
  new NfCollectorFactory(portalCollectors(), { priorityStates, mockCollector });

describe('NfCollectorFactory', () => {
  it('finds an additional collector without changes [CA-06]', () => {
    const extra = {
      info: { code: 'AM', label: 'Amazonas', portal: 'x', notes: '' },
      collect: () => new MockNfCollector().collect(),
    };
    const registry = new NfCollectorFactory([...portalCollectors(), extra], {
      priorityStates: ['AM'],
      mockCollector: false,
    });
    expect(registry.forState('AM')).toBe(extra);
    expect(registry.coverage().states.at(-1)).toMatchObject({
      code: 'AM',
      enabled: true,
    });
  });

  it('reports coverage [CA-15]', () => {
    const coverage = factory(['SP', 'RJ', 'XX']).coverage();
    expect(coverage.supportedStates).toEqual(['SP', 'RJ']);
    expect(coverage.states).toHaveLength(5);
    expect(coverage.states).toContainEqual(
      expect.objectContaining({ code: 'PR', hasAdapter: true, enabled: false }),
    );
    expect(coverage.states).toContainEqual(
      expect.objectContaining({ code: 'BA', requiresFullQr: true }),
    );
  });

  it('refuses unsupported states [CA-07]', () => {
    const registry = factory(['SP', 'AM']);
    expect(() => registry.forState('RJ')).toThrow(
      'Ainda não lemos o QR de notas de RJ. Por enquanto: SP. Use a foto da nota.',
    );
    expect(() => registry.forState('AM')).toThrow(
      'UF AM ainda sem adapter de QR. Use a foto da nota.',
    );
  });

  it('uses the mock collector for any state [CA-06]', () => {
    expect(factory(all, true).forState('AM')).toBeInstanceOf(MockNfCollector);
  });
});
