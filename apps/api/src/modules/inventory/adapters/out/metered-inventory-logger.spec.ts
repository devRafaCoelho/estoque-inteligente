import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RecordingLogger,
  stockOutFakes,
} from '../../../../../test/inventory-fakes.js';
import { ProbeController } from '../../../../../test/probe.controller.js';
import {
  startTestTelemetry,
  type TestTelemetry,
} from '../../../../../test/telemetry.js';
import { createTestApp } from '../../../../../test/test-app.js';
import { METRICS } from '../../../../shared/telemetry/metrics.js';
import {
  Intake,
  wasCorrected,
  type IntakeItemInput,
  type IntakeSource,
} from '../../domain/intake.js';
import { Money } from '../../domain/money.js';
import { Quantity } from '../../domain/quantity.js';
import { MeteredInventoryLogger } from './metered-inventory-logger.js';

const item = (extra: Partial<IntakeItemInput> = {}): IntakeItemInput => ({
  name: 'Arroz',
  quantity: Quantity.of(2, 'kg'),
  category: 'grocery',
  ...extra,
});
const draft = (
  items: IntakeItemInput[],
  userId = 'u',
  source: IntakeSource = 'natural_language',
) => Intake.draft({ userId, source, items, now: new Date() });

describe('metrics', () => {
  let telemetry: TestTelemetry;
  let inner: RecordingLogger;
  let logger: MeteredInventoryLogger;
  const counted = async (name: string) =>
    (await telemetry.points(name)).filter((p) => p.value > 0);

  beforeEach(() => {
    telemetry = startTestTelemetry();
    inner = new RecordingLogger();
    logger = new MeteredInventoryLogger(inner);
  });
  afterEach(() => telemetry.stop());

  it('records HTTP duration by route template and status [CA-01]', async () => {
    const app = await createTestApp({ controllers: [ProbeController] });
    try {
      await fetch(`${app.url}/probe/conflict?id=1`, { headers: app.auth });
      await vi.waitFor(async () =>
        expect(await telemetry.points(METRICS.httpDuration)).toEqual([
          {
            attributes: {
              'http.request.method': 'GET',
              'http.route': '/probe/conflict',
              'http.response.status_code': 409,
            },
            value: 1,
          },
        ]),
      );
    } finally {
      await app.close();
    }
  });

  it('counts a text intake changed in the preview as corrected [CA-02]', async () => {
    const f = stockOutFakes();
    const confirm = async (source: IntakeSource, next: IntakeItemInput) => {
      const intake = draft([item()], f.scope.userId, source);
      await f.intakes.create(intake);
      await f.confirmIn.execute(
        f.scope,
        intake.id,
        { items: [next] },
        { respond: () => ({}) },
      );
      const event = f.logger.events.at(-1);
      logger.intakeConfirmed({
        intakeId: intake.id,
        userId: f.scope.userId,
        itemCount: 1,
        purchaseId: null,
        source: event?.source as IntakeSource,
        corrected: event?.corrected as boolean,
      });
    };
    await confirm('natural_language', item({ quantity: Quantity.of(3, 'kg') }));
    await confirm('natural_language', item());
    await confirm('manual', item({ name: 'Feijão' }));

    const points = await counted(METRICS.intakesConfirmed);
    expect(points.map((p) => p.attributes)).toEqual(
      expect.arrayContaining([
        { source: 'natural_language', corrected: 'true' },
        { source: 'natural_language', corrected: 'false' },
        { source: 'manual', corrected: 'false' },
      ]),
    );
    expect(points).toHaveLength(3);
    expect(inner.events).toHaveLength(3);
  });

  it('detects each kind of correction', () => {
    const other = item({ name: 'Feijão' });
    const before = draft([item(), other]).items;
    const changed = (...next: IntakeItemInput[]) =>
      wasCorrected(before, draft(next).items);

    expect(changed(other, item({ unitPrice: Money.of(5) }))).toBe(false);
    expect(changed(item({ name: 'Arroz integral' }), other)).toBe(true);
    expect(changed(item({ quantity: Quantity.of(2, 'un') }), other)).toBe(true);
    expect(changed(item({ category: 'other' }), other)).toBe(true);
    expect(changed(item({ productId: 'p' }), other)).toBe(true);
    expect(changed(item({ excluded: true }), other)).toBe(true);
    expect(changed(other)).toBe(true);
  });

  it('counts drafts, receipts and invoice collections', async () => {
    logger.intakeDrafted({
      source: 'receipt_photo',
      parser: 'vision',
      itemCount: 1,
      matchedCount: 0,
    });
    logger.receiptFailed({ code: 'ai_timeout' });
    logger.nfCollected({ stateCode: 'SP', success: false, code: 'nf_captcha' });
    logger.parseFallback({ reason: 'x' });

    expect(await counted(METRICS.intakesDrafted)).toEqual([
      { attributes: { source: 'receipt_photo' }, value: 1 },
    ]);
    expect(await counted(METRICS.receiptsParsed)).toEqual([
      { attributes: { outcome: 'success', code: 'none' }, value: 1 },
      { attributes: { outcome: 'failure', code: 'ai_timeout' }, value: 1 },
    ]);
    expect(await counted(METRICS.nfCollections)).toEqual([
      {
        attributes: { state: 'SP', outcome: 'failure', code: 'nf_captcha' },
        value: 1,
      },
    ]);
    expect(inner.events).toHaveLength(4);
  });
});
