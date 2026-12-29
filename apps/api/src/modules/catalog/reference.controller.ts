import {
  BrazilianStateListResponseSchema,
  CategoryListResponseSchema,
  StockUnitListResponseSchema,
  type BrazilianStateListResponse,
  type CategoryListResponse,
  type StockUnitListResponse,
} from '@estoque/contracts';
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../shared/auth/auth.decorators.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { ReferenceService } from './reference.service.js';

/** Rotas públicas: os formulários usam as listas antes do login. */
@ApiTags('reference')
@Public()
@Controller('api')
export class ReferenceController {
  constructor(private readonly references: ReferenceService) {}

  @Get('product-categories')
  @ContractResponse(CategoryListResponseSchema)
  categories(): Promise<CategoryListResponse> {
    return this.references.categories();
  }

  @Get('stock-units')
  @ContractResponse(StockUnitListResponseSchema)
  units(): Promise<StockUnitListResponse> {
    return this.references.units();
  }

  @Get('brazilian-states')
  @ContractResponse(BrazilianStateListResponseSchema)
  states(): Promise<BrazilianStateListResponse> {
    return this.references.states();
  }
}
