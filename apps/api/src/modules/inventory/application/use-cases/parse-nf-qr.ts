import { NfCollectionError } from '../../domain/errors.js';
import type { Intake } from '../../domain/intake.js';
import { NfAccessKey, type NfQrInput } from '../../domain/nf-access-key.js';
import type { InventoryScope } from '../../domain/scope.js';
import type { IntakeDrafter } from '../intake-drafter.js';
import type { InventoryLogger } from '../ports/inventory-logger.js';
import type { CollectedNf } from '../ports/nf-collector.js';
import type { NfAttempt, NfCollectorLog } from '../ports/nf-collector-log.js';
import type { NfCollectorRegistry } from '../ports/nf-collector-registry.js';

export class ParseNfQr {
  constructor(
    private readonly registry: NfCollectorRegistry,
    private readonly attempts: NfCollectorLog,
    private readonly drafter: IntakeDrafter,
    private readonly logger: InventoryLogger,
  ) {}

  async execute(
    scope: InventoryScope,
    body: { qrContent?: string | null; accessKey?: string | null },
  ): Promise<Intake> {
    const input = NfAccessKey.fromInput(body);
    const { value: accessKey, stateCode, model } = input.key;
    const collected = await this.collect(scope.userId, input);

    if (!collected.items.length) {
      throw new NfCollectionError(
        'nf_empty_items',
        'A nota não retornou itens. Use a foto da nota.',
      );
    }
    return this.drafter.draft(
      scope,
      {
        source: 'nf_qr',
        rawInput: input.qrContent || accessKey,
        stateCode,
        accessKey,
        storeName: collected.storeName,
        rawPayload: {
          parser: 'nf_collector',
          collector: collected.collector,
          action: 'add',
          storeName: collected.storeName,
          accessKey,
          stateCode,
          model,
          consultaUrl: collected.consultaUrl,
        },
      },
      collected.items.map((item, index) => ({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        category: 'other',
        unitPrice: item.unitPrice,
        confidence: 0.9,
        sortOrder: item.sortOrder ?? index,
      })),
    );
  }

  /** Consulta o portal fora de transação e registra a tentativa. */
  private async collect(
    userId: string,
    input: NfQrInput,
  ): Promise<CollectedNf> {
    const { value: accessKey, stateCode } = input.key;
    const base = { userId, stateCode, accessKey };
    let collected: CollectedNf;
    try {
      collected = await this.registry.forState(stateCode).collect(input);
    } catch (error) {
      const failure =
        error instanceof NfCollectionError
          ? error
          : new NfCollectionError(
              'nf_collector_failed',
              'Não consegui ler a nota agora. Tente a foto da nota.',
            );
      const { code, info } = failure;
      this.logger.nfCollected({ stateCode, success: false, code });
      await this.record({
        ...base,
        sourceUrl: info.consultaUrl ?? null,
        success: false,
        errorMessage: failure.detail,
        metadata: info.noAdapter ? { code, reason: 'no_adapter' } : { code },
      });
      throw failure;
    }
    this.logger.nfCollected({ stateCode, success: true, code: null });
    await this.record({
      ...base,
      sourceUrl: collected.consultaUrl,
      success: true,
      metadata: {
        collector: collected.collector,
        itemCount: collected.items.length,
      },
    });
    return collected;
  }

  private async record(attempt: NfAttempt): Promise<void> {
    try {
      await this.attempts.record(attempt);
    } catch {
      this.logger.nfLogFailed({ stateCode: attempt.stateCode });
    }
  }
}
