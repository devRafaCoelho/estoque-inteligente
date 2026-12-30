import { Stack, type StackProps } from 'aws-cdk-lib';
import { CfnBudget } from 'aws-cdk-lib/aws-budgets';
import type { Construct } from 'constructs';
import { alertEmail, PREFIX } from './settings.js';

/** Alarme de custo, publicado antes de qualquer outro recurso (ADR-0012). */
export class BudgetStack extends Stack {
  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props);
    const email = alertEmail(this);
    new CfnBudget(this, 'Budget', {
      budget: {
        budgetName: `${PREFIX}-monthly`,
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: 1, unit: 'USD' },
        // Créditos esconderiam um recurso pago criado por engano.
        costTypes: { includeCredit: false, includeRefund: false },
      },
      notificationsWithSubscribers: ['ACTUAL', 'FORECASTED'].map(
        (notificationType) => ({
          notification: {
            notificationType,
            comparisonOperator: 'GREATER_THAN',
            threshold: 100,
            thresholdType: 'PERCENTAGE',
          },
          subscribers: [{ subscriptionType: 'EMAIL', address: email }],
        }),
      ),
    });
  }
}
