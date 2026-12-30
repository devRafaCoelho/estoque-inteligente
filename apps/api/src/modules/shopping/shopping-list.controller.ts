import {
  ShoppingItemAddRequestSchema,
  ShoppingItemAddResponseSchema,
  ShoppingItemDeleteResponseSchema,
  ShoppingItemResponseSchema,
  ShoppingItemUpdateRequestSchema,
  ShoppingListGenerateRequestSchema,
  ShoppingListResponseSchema,
  ShoppingPreviewQuerySchema,
  ShoppingSuggestionsResponseSchema,
  ShoppingViewModeRequestSchema,
  type ShoppingItemAddRequest,
  type ShoppingItemAddResponse,
  type ShoppingItemDeleteResponse,
  type ShoppingItemResponse,
  type ShoppingItemUpdateRequest,
  type ShoppingListGenerateRequest,
  type ShoppingListResponse,
  type ShoppingPreviewQuery,
  type ShoppingSuggestionsResponse,
  type ShoppingViewModeRequest,
} from '@estoque/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { ShoppingListService } from './shopping-list.service.js';

@ApiTags('shopping-lists')
@ApiBearerAuth()
@Scoped()
@Controller('api/shopping-lists')
export class ShoppingListController {
  constructor(private readonly lists: ShoppingListService) {}

  @Get('active')
  @ContractResponse(ShoppingListResponseSchema)
  async active(
    @CurrentScope() scope: HouseholdScope,
  ): Promise<ShoppingListResponse> {
    return { list: await this.lists.active(scope) };
  }

  @Get('suggestions-preview')
  @ContractResponse(ShoppingSuggestionsResponseSchema)
  async preview(
    @CurrentScope() scope: HouseholdScope,
    @Query({ schema: ShoppingPreviewQuerySchema }) query: ShoppingPreviewQuery,
  ): Promise<ShoppingSuggestionsResponse> {
    return { preview: await this.lists.preview(scope, query.mode) };
  }

  @Post('generate')
  @HttpCode(200)
  @ContractResponse(ShoppingListResponseSchema)
  async generate(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: ShoppingListGenerateRequestSchema })
    body: ShoppingListGenerateRequest,
  ): Promise<ShoppingListResponse> {
    return { list: await this.lists.generate(scope, body.mode) };
  }

  @Patch('view-mode')
  @ContractResponse(ShoppingListResponseSchema)
  async setViewMode(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: ShoppingViewModeRequestSchema })
    body: ShoppingViewModeRequest,
  ): Promise<ShoppingListResponse> {
    return { list: await this.lists.setViewMode(scope, body.viewMode) };
  }

  @Post('items')
  @ContractResponse(ShoppingItemAddResponseSchema, { status: 201 })
  add(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: ShoppingItemAddRequestSchema })
    body: ShoppingItemAddRequest,
  ): Promise<ShoppingItemAddResponse> {
    return this.lists.add(scope, body);
  }

  @Patch('items/:id')
  @ContractResponse(ShoppingItemResponseSchema)
  async update(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: ShoppingItemUpdateRequestSchema })
    body: ShoppingItemUpdateRequest,
  ): Promise<ShoppingItemResponse> {
    return { item: await this.lists.update(scope, id, body) };
  }

  @Delete('items')
  @ContractResponse(ShoppingListResponseSchema)
  async clear(
    @CurrentScope() scope: HouseholdScope,
  ): Promise<ShoppingListResponse> {
    return { list: await this.lists.clear(scope) };
  }

  @Delete('items/:id')
  @ContractResponse(ShoppingItemDeleteResponseSchema)
  remove(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<ShoppingItemDeleteResponse> {
    return this.lists.remove(scope, id);
  }
}
