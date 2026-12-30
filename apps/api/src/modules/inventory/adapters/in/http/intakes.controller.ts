import {
  DraftClearResponseSchema,
  IntakeCreateRequestSchema,
  IntakeListQuerySchema,
  IntakeListResponseSchema,
  IntakeParseTextRequestSchema,
  IntakeParseNfRequestSchema,
  IntakeResponseSchema,
  IntakeConfirmRequestSchema,
  IntakeConfirmResponseSchema,
  type IntakeConfirmRequest,
  type IntakeConfirmResponse,
  IntakeUpdateRequestSchema,
  type DraftClearResponse,
  type IntakeCreateRequest,
  type IntakeListQuery,
  type IntakeListResponse,
  type IntakeParseTextRequest,
  type IntakeParseNfRequest,
  type IntakeResponse,
  type IntakeUpdateRequest,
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
  UploadedFile,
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
import { ConfirmIntake } from '../../../application/use-cases/confirm-intake.js';
import { ContractResponse } from '../../../../../shared/openapi/openapi.js';
import { DailyLimit } from '../../../../../shared/rate-limit/rate-limit.guard.js';
import { ParseIntakeText } from '../../../application/use-cases/parse-intake-text.js';
import { ParseReceiptPhoto } from '../../../application/use-cases/parse-receipt-photo.js';
import { ParseNfQr } from '../../../application/use-cases/parse-nf-qr.js';
import { CancelIntake } from '../../../application/use-cases/cancel-intake.js';
import { ClearIntakeDrafts } from '../../../application/use-cases/clear-intake-drafts.js';
import { CreateManualIntake } from '../../../application/use-cases/create-manual-intake.js';
import { GetIntake } from '../../../application/use-cases/get-intake.js';
import { ListIntakes } from '../../../application/use-cases/list-intakes.js';
import { UpdateIntake } from '../../../application/use-cases/update-intake.js';
import {
  ReceiptUpload,
  requireReceipt,
  type UploadedReceipt,
} from './receipt-upload.js';
import { toIntakeDto, toItemInput, toSummaryDto } from './intake.mapper.js';

@ApiTags('intakes')
@ApiBearerAuth()
@Scoped()
@Controller('api/intakes')
export class IntakesController {
  constructor(
    private readonly listIntakes: ListIntakes,
    private readonly createManual: CreateManualIntake,
    private readonly clearDrafts: ClearIntakeDrafts,
    private readonly getIntake: GetIntake,
    private readonly updateIntake: UpdateIntake,
    private readonly cancelIntake: CancelIntake,
    private readonly parseIntakeText: ParseIntakeText,
    private readonly parseReceiptPhoto: ParseReceiptPhoto,
    private readonly parseNfQr: ParseNfQr,
    private readonly confirmIntake: ConfirmIntake,
  ) {}

  @Get()
  @ContractResponse(IntakeListResponseSchema)
  async list(
    @CurrentScope() scope: HouseholdScope,
    @Query({ schema: IntakeListQuerySchema }) query: IntakeListQuery,
  ): Promise<IntakeListResponse> {
    const page = await this.listIntakes.execute(scope, query);
    return {
      intakes: page.intakes.map(toSummaryDto),
      nextCursor: page.nextCursor,
    };
  }

  @Post()
  @ContractResponse(IntakeResponseSchema, { status: 201 })
  async create(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: IntakeCreateRequestSchema }) body: IntakeCreateRequest,
  ): Promise<IntakeResponse> {
    const intake = await this.createManual.execute(scope, {
      storeName: body.storeName,
      items: body.items.map(toItemInput),
    });
    return { intake: toIntakeDto(intake) };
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
  @ContractResponse(IntakeResponseSchema, { status: 201 })
  async parseText(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: IntakeParseTextRequestSchema })
    body: IntakeParseTextRequest,
  ): Promise<IntakeResponse> {
    const intake = await this.parseIntakeText.execute(scope, body.text);
    return { intake: toIntakeDto(intake) };
  }

  @Post('parse-image')
  @DailyLimit('parse')
  @ReceiptUpload()
  @ContractResponse(IntakeResponseSchema, { status: 201 })
  async parseImage(
    @CurrentScope() scope: HouseholdScope,
    @UploadedFile() file: UploadedReceipt | undefined,
  ): Promise<IntakeResponse> {
    const intake = await this.parseReceiptPhoto.execute(
      scope,
      requireReceipt(file),
    );
    return { intake: toIntakeDto(intake) };
  }

  @Post('parse-nf-qr')
  @ContractResponse(IntakeResponseSchema, { status: 201 })
  async parseNf(
    @CurrentScope() scope: HouseholdScope,
    @Body({ schema: IntakeParseNfRequestSchema }) body: IntakeParseNfRequest,
  ): Promise<IntakeResponse> {
    return { intake: toIntakeDto(await this.parseNfQr.execute(scope, body)) };
  }

  @Get(':id')
  @ContractResponse(IntakeResponseSchema)
  async get(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<IntakeResponse> {
    return { intake: toIntakeDto(await this.getIntake.execute(scope, id)) };
  }

  @Patch(':id')
  @ContractResponse(IntakeResponseSchema)
  async update(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: IntakeUpdateRequestSchema }) body: IntakeUpdateRequest,
  ): Promise<IntakeResponse> {
    const intake = await this.updateIntake.execute(scope, id, {
      storeName: body.storeName,
      items: body.items.map(toItemInput),
    });
    return { intake: toIntakeDto(intake) };
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @RequiresIdempotencyKey()
  @ContractResponse(IntakeConfirmResponseSchema)
  async confirm(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
    @Body({ schema: IntakeConfirmRequestSchema }) body: IntakeConfirmRequest,
    @Idempotency() idempotency: HttpIdempotency,
  ): Promise<IntakeConfirmResponse> {
    return idempotency.send(
      await this.confirmIntake.execute(
        scope,
        id,
        {
          storeName: body.storeName,
          purchasedAt: body.purchasedAt ? new Date(body.purchasedAt) : null,
          items: body.items.map(toItemInput),
        },
        {
          claim: idempotency.claim(body),
          respond: ({ intake, products, purchase }) =>
            IntakeConfirmResponseSchema.parse({
              intake: toIntakeDto(intake),
              products,
              purchase: purchase && {
                ...purchase,
                purchasedAt: purchase.purchasedAt.toISOString(),
              },
            }),
        },
      ),
    );
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ContractResponse(IntakeResponseSchema)
  async cancel(
    @CurrentScope() scope: HouseholdScope,
    @Param('id') id: string,
  ): Promise<IntakeResponse> {
    return {
      intake: toIntakeDto(await this.cancelIntake.execute(scope, id)),
    };
  }
}
