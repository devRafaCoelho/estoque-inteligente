import { Module, type DynamicModule, type Type } from '@nestjs/common';
import { DashboardStatsQuery } from './dashboard-stats.query.js';
import { DashboardController } from './dashboard.controller.js';

@Module({
  controllers: [DashboardController],
  providers: [DashboardStatsQuery],
})
export class DashboardModule {
  /** `deps` exporta `DASHBOARD_ALERTS_REFRESH`. */
  static withDeps(deps: Type | DynamicModule): DynamicModule {
    return { module: DashboardModule, imports: [deps] };
  }
}
