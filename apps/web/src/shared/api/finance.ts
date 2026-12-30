import {
  FinanceByCategoryResponseSchema,
  FinanceSeriesResponseSchema,
  FinanceSummaryResponseSchema,
  FinanceTipsResponseSchema,
} from '@estoque/contracts';
import { api } from '../api-client';

const FINANCE = '/api/finance';

export interface FinancePeriod {
  year?: number | string;
  month?: number | string;
}

export const getFinanceSummary = () =>
  api.get(`${FINANCE}/summary`, FinanceSummaryResponseSchema);
export const getFinanceByCategory = ({ year, month }: FinancePeriod = {}) =>
  api.get(`${FINANCE}/by-category`, FinanceByCategoryResponseSchema, {
    query: { year, month },
  });
export const getFinanceSeries = ({ year }: FinancePeriod = {}) =>
  api.get(`${FINANCE}/series`, FinanceSeriesResponseSchema, {
    query: { year },
  });
export const getFinanceTips = ({ year, month }: FinancePeriod = {}) =>
  api.get(`${FINANCE}/tips`, FinanceTipsResponseSchema, {
    query: { year, month },
  });
