import {
  ProductBatchCreateRequestSchema,
  ProductBatchResponseSchema,
  ProductCreateRequestSchema,
  ProductDeleteResponseSchema,
  ProductDetailResponseSchema,
  ProductListQuerySchema,
  ProductListResponseSchema,
  ProductUpdateRequestSchema,
  type ProductBatchCreateRequest,
  type ProductBatchResponse,
  type ProductCreateRequest,
  type ProductDeleteResponse,
  type ProductDetailResponse,
  type ProductListQuery,
  type ProductListResponse,
  type ProductUpdateRequest,
} from '@estoque/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentScope,
  Scoped,
} from '../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { ProductService } from './product.service.js';

@ApiTags('products')
@ApiBearerAuth()
@Scoped()
@Controller('api/products')
export class ProductsController {
  constructor(private readonly products: ProductService) {}

  @Get()
  @ContractResponse(ProductListResponseSchema)
  list(
    @CurrentScope() scope: HouseholdScope,
    @Query({ schema: ProductListQuerySchema }) query: ProductListQuery,
  ): Promise<ProductListResponse> {
    return this.products.list(scope, query);
  }

  @Post()
  @ContractResponse(ProductDetailResponseSchema, { status: 201 })
  async create(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: ProductCreateRequestSchema }) body: ProductCreateRequest,
  ): Promise<ProductDetailResponse> {
    return { product: await this.products.create(scope, body) };
  }

  @Post('batch')
  @ContractResponse(ProductBatchResponseSchema, { status: 201 })
  createBatch(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: ProductBatchCreateRequestSchema })
    body: ProductBatchCreateRequest,
  ): Promise<ProductBatchResponse> {
    return this.products.createBatch(scope, body.products);
  }

  @Get(':id')
  @ContractResponse(ProductDetailResponseSchema)
  async get(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<ProductDetailResponse> {
    return { product: await this.products.get(scope, id) };
  }

  @Patch(':id')
  @ContractResponse(ProductDetailResponseSchema)
  async update(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: ProductUpdateRequestSchema }) body: ProductUpdateRequest,
  ): Promise<ProductDetailResponse> {
    return { product: await this.products.update(scope, id, body) };
  }

  @Delete(':id')
  @ContractResponse(ProductDeleteResponseSchema)
  remove(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<ProductDeleteResponse> {
    return this.products.remove(scope, id);
  }
}
