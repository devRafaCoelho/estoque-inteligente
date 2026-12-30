import { describe, expect, it } from 'vitest';
import { intakeEvent, stockOutEvent } from '../../../test/event-fixtures.js';
import { EventConsumers } from './event-consumers.js';
import { IntegrationEventSchema } from './events.js';

describe('IntegrationEventSchema', () => {
  it('accepts both events after a JSON round trip [CA-01, CA-02]', () => {
    for (const event of [intakeEvent(), stockOutEvent()]) {
      expect(
        IntegrationEventSchema.parse(JSON.parse(JSON.stringify(event))),
      ).toEqual(event);
    }
  });

  it('rejects fractional cents and unknown types [CA-01]', () => {
    const event = intakeEvent();
    const items = event.items.map((i) => ({ ...i, totalCents: 1.5 }));
    expect(IntegrationEventSchema.safeParse({ ...event, items }).success).toBe(
      false,
    );
    expect(
      IntegrationEventSchema.safeParse({ ...event, type: 'X' }).success,
    ).toBe(false);
  });
});

describe('EventConsumers', () => {
  it('selects consumers by type and refuses duplicates', () => {
    const consumers = new EventConsumers();
    const consumer = {
      name: 'a',
      types: ['IntakeConfirmed'] as const,
      handle: async () => {},
    };
    consumers.register(consumer);
    expect(consumers.of({ type: 'IntakeConfirmed' })).toHaveLength(1);
    expect(consumers.of({ type: 'StockOutConfirmed' })).toHaveLength(0);
    expect(() => consumers.register(consumer)).toThrow();
  });
});
