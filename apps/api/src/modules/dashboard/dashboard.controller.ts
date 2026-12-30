import {
  DashboardStatsResponseSchema,
  type DashboardStatsResponse,
} from '@estoque/contracts';
import { Controller, Get, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PinoLogger } from 'nestjs-pino';
import {
  CurrentScope,
  Scoped,
} from '../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { DashboardStatsQuery } from './dashboard-stats.query.js';
import {
  DASHBOARD_ALERTS_REFRESH,
  type DashboardAlertsRefresh,
} from './dashboard.collaborators.js';

@ApiTags('dashboard')
@ApiBearerAuth()
@Scoped()
@Controller('api/dashboard')
export class DashboardController {
  constructor(
    @Inject(DashboardStatsQuery) private readonly query: DashboardStatsQuery,
    @Inject(DASHBOARD_ALERTS_REFRESH)
    private readonly alerts: DashboardAlertsRefresh,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  @Get('stats')
  @ContractResponse(DashboardStatsResponseSchema)
  async stats(
    @CurrentScope() scope: HouseholdScope,
  ): Promise<DashboardStatsResponse> {
    try {
      await this.alerts.evaluate(scope.userId);
    } catch (error) {
      this.logger.warn(
        {
          event: 'dashboard.alerts_failed',
          userId: scope.userId,
          error: error instanceof Error ? error.name : 'unknown',
        },
        'dashboard.alerts_failed',
      );
    }
    return this.query.execute(scope);
  }
}
