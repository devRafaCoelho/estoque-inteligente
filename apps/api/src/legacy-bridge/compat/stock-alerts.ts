import { Injectable } from '@nestjs/common';
import type { StockAlerts } from '../../modules/catalog/catalog.collaborators.js';
import { evaluateLegacyStockAlerts } from '../legacy-app.js';

/** Transitório até o módulo `notifications` (Etapa 6). */
@Injectable()
export class CompatStockAlerts implements StockAlerts {
  evaluate(userId: string): Promise<void> {
    return evaluateLegacyStockAlerts(userId);
  }
}
