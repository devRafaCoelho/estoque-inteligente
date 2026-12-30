import {
  SharedShoppingItemResponseSchema,
  SharedShoppingItemUpdateRequestSchema,
  SharedShoppingListResponseSchema,
  ShoppingShareCreateResponseSchema,
  ShoppingShareListResponseSchema,
  ShoppingShareRevokeResponseSchema,
  type SharedShoppingItemResponse,
  type SharedShoppingItemUpdateRequest,
  type SharedShoppingListResponse,
  type ShoppingShareCreateResponse,
  type ShoppingShareListResponse,
  type ShoppingShareRevokeResponse,
} from '@estoque/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../../shared/auth/auth.decorators.js';
import {
  CurrentScope,
  Scoped,
} from '../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { ShoppingShareService } from './shopping-share.service.js';

@ApiTags('shopping-lists')
@ApiBearerAuth()
@Scoped()
@Controller('api/shopping-lists/shares')
export class ShoppingShareController {
  constructor(private readonly shares: ShoppingShareService) {}

  @Get()
  @ContractResponse(ShoppingShareListResponseSchema)
  list(
    @CurrentScope() scope: HouseholdScope,
  ): Promise<ShoppingShareListResponse> {
    return this.shares.list(scope);
  }

  @Post()
  @ContractResponse(ShoppingShareCreateResponseSchema, { status: 201 })
  create(
    @CurrentScope() scope: HouseholdScope,
  ): Promise<ShoppingShareCreateResponse> {
    return this.shares.create(scope);
  }

  @Delete(':shareId')
  @ContractResponse(ShoppingShareRevokeResponseSchema)
  revoke(
    @CurrentScope() scope: HouseholdScope,
    @Param('shareId') shareId: string,
  ): Promise<ShoppingShareRevokeResponse> {
    return this.shares.revoke(scope.userId, shareId);
  }
}

/** Acesso sem login, autorizado pelo token do link. */
@ApiTags('shopping-lists')
@Public()
@Controller('api/shopping-lists/shares/public')
export class SharedShoppingListController {
  constructor(private readonly shares: ShoppingShareService) {}

  @Get(':token')
  @ContractResponse(SharedShoppingListResponseSchema)
  async view(
    @Param('token') token: string,
  ): Promise<SharedShoppingListResponse> {
    return { list: await this.shares.view(token) };
  }

  @Patch(':token/items/:itemId')
  @ContractResponse(SharedShoppingItemResponseSchema)
  check(
    @Param('token') token: string,
    @Param('itemId') itemId: string,
    @Body({ schema: SharedShoppingItemUpdateRequestSchema })
    body: SharedShoppingItemUpdateRequest,
  ): Promise<SharedShoppingItemResponse> {
    return this.shares.check(token, itemId, body.checked);
  }
}
