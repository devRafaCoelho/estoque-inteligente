import {
  NfCoverageResponseSchema,
  NfStatsQuerySchema,
  NfStatsResponseSchema,
  type NfCoverageResponse,
  type NfStatsQuery,
  type NfStatsResponse,
} from '@estoque/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  Public,
  type AuthenticatedUser,
} from '../../../../../shared/auth/auth.decorators.js';
import { ContractResponse } from '../../../../../shared/openapi/openapi.js';
import { GetNfCoverage } from '../../../application/use-cases/get-nf-coverage.js';
import { GetNfStats } from '../../../application/use-cases/get-nf-stats.js';

@ApiTags('nf')
@Controller('api/nf')
export class NfController {
  constructor(
    private readonly getCoverage: GetNfCoverage,
    private readonly getStats: GetNfStats,
  ) {}

  @Get('coverage')
  @Public()
  @ContractResponse(NfCoverageResponseSchema)
  coverage(): NfCoverageResponse {
    return this.getCoverage.execute();
  }

  @Get('collector-stats')
  @ApiBearerAuth()
  @ContractResponse(NfStatsResponseSchema)
  async stats(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: NfStatsQuerySchema }) { days }: NfStatsQuery,
  ): Promise<NfStatsResponse> {
    const stats = await this.getStats.execute(user.id, days);
    return {
      days,
      byState: stats.map(({ stateCode, ...counts }) => ({
        state_code: stateCode,
        ...counts,
      })),
    };
  }
}
