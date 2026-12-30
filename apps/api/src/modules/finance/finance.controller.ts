import {
  FinanceByCategoryResponseSchema,
  FinanceMonthQuerySchema,
  FinanceSeriesResponseSchema,
  FinanceSummaryResponseSchema,
  FinanceTipsResponseSchema,
  FinanceYearQuerySchema,
  type FinanceByCategoryResponse,
  type FinanceMonthQuery,
  type FinanceSeriesResponse,
  type FinanceSummaryResponse,
  type FinanceTipsResponse,
  type FinanceYearQuery,
} from '@estoque/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentScope,
  Scoped,
} from '../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { FinanceReader } from './finance-reader.js';

@ApiTags('finance')
@ApiBearerAuth()
@Scoped()
@Controller('api/finance')
export class FinanceController {
  constructor(private readonly finance: FinanceReader) {}

  @Get('summary')
  @ContractResponse(FinanceSummaryResponseSchema)
  summary(
    @CurrentScope() scope: HouseholdScope,
  ): Promise<FinanceSummaryResponse> {
    return this.finance.summary(scope);
  }

  @Get('by-category')
  @ContractResponse(FinanceByCategoryResponseSchema)
  byCategory(
    @CurrentScope() scope: HouseholdScope,
    @Query({ schema: FinanceMonthQuerySchema }) query: FinanceMonthQuery,
  ): Promise<FinanceByCategoryResponse> {
    return this.finance.byCategory(scope, query);
  }

  @Get('series')
  @ContractResponse(FinanceSeriesResponseSchema)
  series(
    @CurrentScope() scope: HouseholdScope,
    @Query({ schema: FinanceYearQuerySchema }) query: FinanceYearQuery,
  ): Promise<FinanceSeriesResponse> {
    return this.finance.series(scope, query);
  }

  @Get('tips')
  @ContractResponse(FinanceTipsResponseSchema)
  tips(
    @CurrentScope() scope: HouseholdScope,
    @Query({ schema: FinanceMonthQuerySchema }) query: FinanceMonthQuery,
  ): Promise<FinanceTipsResponse> {
    return this.finance.tips(scope, query);
  }
}
