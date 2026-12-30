import {
  DraftClearResponseSchema,
  StockOutConfirmRequestSchema,
  StockOutConfirmResponseSchema,
  type StockOutConfirmRequest,
  type StockOutConfirmResponse,
  StockOutCreateRequestSchema,
  StockOutListQuerySchema,
  StockOutListResponseSchema,
  StockOutParseTextRequestSchema,
  StockOutResponseSchema,
  StockOutUpdateRequestSchema,
  type DraftClearResponse,
  type StockOutCreateRequest,
  type StockOutListQuery,
  type StockOutListResponse,
  type StockOutParseTextRequest,
  type StockOutResponse,
  type StockOutUpdateRequest,
} from '@estoque/contracts';
import {
  Body,
  Controller,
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
} from '../../../../../shared/household-scope/household-scope.guard.js';
import type { HouseholdScope } from '../../../../../shared/household-scope/household-scope.js';
import {
  RequiresIdempotencyKey,
  Idempotency,
  type HttpIdempotency,
} from '../../../../../shared/idempotency/idempotency.http.js';
import { ConfirmStockOut } from '../../../application/use-cases/confirm-stock-out.js';
import { ContractResponse } from '../../../../../shared/openapi/openapi.js';
import { DailyLimit } from '../../../../../shared/rate-limit/rate-limit.guard.js';
import { CancelStockOut } from '../../../application/use-cases/cancel-stock-out.js';
import { ClearStockOutDrafts } from '../../../application/use-cases/clear-stock-out-drafts.js';
import { CreateStockOutDraft } from '../../../application/use-cases/create-stock-out-draft.js';
import { GetStockOut } from '../../../application/use-cases/get-stock-out.js';
import { ListStockOuts } from '../../../application/use-cases/list-stock-outs.js';
import { ParseStockOutText } from '../../../application/use-cases/parse-stock-out-text.js';
import { UpdateStockOut } from '../../../application/use-cases/update-stock-out.js';
import type { StockOut } from '../../../domain/stock-out.js';
import {
  toStockOutDto,
  toStockOutItemInput,
  toStockOutSummaryDto,
} from './stock-out.mapper.js';

const respond = (stockOut: StockOut): StockOutResponse => ({
  stockOut: toStockOutDto(stockOut),
});

@ApiTags('stock-outs')
@ApiBearerAuth()
@Scoped()
@Controller('api/stock-outs')
export class StockOutsController {
  constructor(
    private readonly listStockOuts: ListStockOuts,
    private readonly createDraft: CreateStockOutDraft,
    private readonly clearDrafts: ClearStockOutDrafts,
    private readonly getStockOut: GetStockOut,
    private readonly updateStockOut: UpdateStockOut,
    private readonly cancelStockOut: CancelStockOut,
    private readonly parseStockOutText: ParseStockOutText,
    private readonly confirmStockOut: ConfirmStockOut,
  ) {}

  @Get()
  @ContractResponse(StockOutListResponseSchema)
  async list(
    @CurrentScope() scope: HouseholdScope,
    @Query({ schema: StockOutListQuerySchema }) query: StockOutListQuery,
  ): Promise<StockOutListResponse> {
    const page = await this.listStockOuts.execute(scope, query);
    return {
      stockOuts: page.stockOuts.map(toStockOutSummaryDto),
      nextCursor: page.nextCursor,
    };
  }

  @Post()
  @ContractResponse(StockOutResponseSchema, { status: 201 })
  async create(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: StockOutCreateRequestSchema }) body: StockOutCreateRequest,
  ): Promise<StockOutResponse> {
    return respond(
      await this.createDraft.execute(scope, {
        source: body.source,
        items: body.items.map((item) => ({
          ...item,
          productId: item.productId.toLowerCase(),
        })),
      }),
    );
  }

  @Post('clear-drafts')
  @HttpCode(200)
  @ContractResponse(DraftClearResponseSchema)
  async clear(
    @CurrentScope() scope: HouseholdScope,
  ): Promise<DraftClearResponse> {
    return { cleared: await this.clearDrafts.execute(scope) };
  }

  @Post('parse-text')
  @DailyLimit('parse')
  @ContractResponse(StockOutResponseSchema, { status: 201 })
  async parseText(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: StockOutParseTextRequestSchema })
    body: StockOutParseTextRequest,
  ): Promise<StockOutResponse> {
    return respond(await this.parseStockOutText.execute(scope, body.text));
  }

  @Get(':id')
  @ContractResponse(StockOutResponseSchema)
  async get(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<StockOutResponse> {
    return respond(await this.getStockOut.execute(scope, id));
  }

  @Patch(':id')
  @ContractResponse(StockOutResponseSchema)
  async update(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: StockOutUpdateRequestSchema }) body: StockOutUpdateRequest,
  ): Promise<StockOutResponse> {
    return respond(
      await this.updateStockOut.execute(
        scope,
        id,
        body.items.map(toStockOutItemInput),
      ),
    );
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @RequiresIdempotencyKey()
  @ContractResponse(StockOutConfirmResponseSchema)
  async confirm(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: StockOutConfirmRequestSchema })
    body: StockOutConfirmRequest,
    @Idempotency() idempotency: HttpIdempotency,
  ): Promise<StockOutConfirmResponse> {
    return idempotency.send(
      await this.confirmStockOut.execute(
        scope,
        id,
        body.items.map(toStockOutItemInput),
        {
          claim: idempotency.claim(body),
          respond: ({ stockOut, products }) =>
            StockOutConfirmResponseSchema.parse({
              stockOut: toStockOutDto(stockOut),
              products,
            }),
        },
      ),
    );
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ContractResponse(StockOutResponseSchema)
  async cancel(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<StockOutResponse> {
    return respond(await this.cancelStockOut.execute(scope, id));
  }
}
