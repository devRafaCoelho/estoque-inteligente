import {
  ProductAliasCreateRequestSchema,
  ProductAliasDeleteResponseSchema,
  ProductAliasListResponseSchema,
  ProductAliasResponseSchema,
  type ProductAliasCreateRequest,
  type ProductAliasDeleteResponse,
  type ProductAliasListResponse,
  type ProductAliasResponse,
} from '@estoque/contracts';
import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentScope,
  Scoped,
} from '../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { AliasService } from './alias.service.js';

@ApiTags('products')
@ApiBearerAuth()
@Scoped()
@Controller('api/products/:id/aliases')
export class AliasesController {
  constructor(private readonly aliases: AliasService) {}

  @Get()
  @ContractResponse(ProductAliasListResponseSchema)
  async list(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<ProductAliasListResponse> {
    return { aliases: await this.aliases.list(scope, id) };
  }

  @Post()
  @ContractResponse(ProductAliasResponseSchema, { status: 201 })
  async add(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: ProductAliasCreateRequestSchema })
    body: ProductAliasCreateRequest,
  ): Promise<ProductAliasResponse> {
    return { alias: await this.aliases.add(scope, id, body.alias) };
  }

  @Delete(':aliasId')
  @ContractResponse(ProductAliasDeleteResponseSchema)
  remove(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Param('aliasId') aliasId: string,
  ): Promise<ProductAliasDeleteResponse> {
    return this.aliases.remove(scope, id, aliasId);
  }
}
