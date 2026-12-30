import { DashboardStatsResponseSchema } from '@estoque/contracts';
import { api } from '../../../shared/api-client';

export const getDashboardStats = () =>
  api.get('/api/dashboard/stats', DashboardStatsResponseSchema);
