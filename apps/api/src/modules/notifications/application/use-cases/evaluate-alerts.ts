import { historyStart, planAlerts } from '../../domain/alerts.js';
import type { Dispatcher } from '../dispatcher.js';
import type { Clock, IdGenerator } from '../ports/clock.js';
import type { NotificationRepository } from '../ports/notification-repository.js';
import {
  reasonOf,
  type NotificationsLogger,
} from '../ports/notifications-logger.js';
import type { Recipients } from '../ports/recipients.js';
import type { StockSource } from '../ports/stock-source.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';

export class EvaluateAlerts {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly recipients: Recipients,
    private readonly stock: StockSource,
    private readonly notifications: NotificationRepository,
    private readonly dispatcher: Dispatcher,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly logger: NotificationsLogger,
  ) {}

  /** Devolve quantos alertas foram criados. */
  async execute(userId: string): Promise<number> {
    const count = await this.uow.run(async () => {
      await this.notifications.lock(userId);
      const recipient = await this.recipients.find(userId);
      if (!recipient) return 0;
      const { preferences } = recipient;
      const stock = await this.stock.load(userId);
      if (!stock.items.length) return 0;
      const now = this.clock.now();
      const recent = await this.notifications.recent(
        userId,
        historyStart(preferences, now),
      );
      const notifications = planAlerts({
        stock,
        preferences,
        recent,
        now,
      }).map((draft) => ({
        ...draft,
        id: this.ids.next(),
        userId,
        readAt: null,
        createdAt: now,
      }));
      await this.dispatcher.publish({ recipient, notifications, now });
      return notifications.length;
    });
    if (count) this.logger.created({ userId, count });
    return count;
  }

  /** Para leituras: uma falha não impede a resposta. */
  async refresh(userId: string): Promise<void> {
    try {
      await this.execute(userId);
    } catch (error) {
      this.logger.evaluationFailed({ userId, reason: reasonOf(error) });
    }
  }

  async executeForHousehold(
    userId: string,
    householdId: string | null,
  ): Promise<void> {
    // Ordem fixa dos locks evita deadlock entre eventos da mesma casa.
    const members = [...(await this.stock.members(userId, householdId))].sort();
    for (const member of members) await this.execute(member);
  }
}
