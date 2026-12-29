import {
  ProductConsumeRequestSchema,
  ProductResponseSchema,
  type ProductConsumeRequest,
  type ProductResponse,
} from '@estoque/contracts';
import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentScope,
  Scoped,
} from '../../../../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../../../../shared/household-scope/household-scope.js';
import { ContractResponse } from '../../../../../shared/openapi/openapi.js';
import { QuickConsume } from '../../../application/use-cases/quick-consume.js';
import { QuickMarkOut } from '../../../application/use-cases/quick-mark-out.js';

@ApiTags('products')
@ApiBearerAuth()
@Scoped()
@Controller('api/products')
export class QuickStockOutController {
  constructor(
    private readonly quickConsume: QuickConsume,
    private readonly quickMarkOut: QuickMarkOut,
  ) {}

  @Post(':id/consume')
  @HttpCode(200)
  @ContractResponse(ProductResponseSchema)
  async consume(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: ProductConsumeRequestSchema }) body: ProductConsumeRequest,
  ): Promise<ProductResponse> {
    return {
      product: await this.quickConsume.execute(scope, id.toLowerCase(), body),
    };
  }

  @Post(':id/mark-out')
  @HttpCode(200)
  @ContractResponse(ProductResponseSchema)
  async markOut(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<ProductResponse> {
    return {
      product: await this.quickMarkOut.execute(scope, id.toLowerCase()),
    };
  }
}
