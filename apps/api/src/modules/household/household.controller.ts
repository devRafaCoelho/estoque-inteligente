import {
  HouseholdCreateRequestSchema,
  HouseholdInviteAcceptRequestSchema,
  HouseholdInviteCreatedResponseSchema,
  HouseholdInviteCreateRequestSchema,
  HouseholdInviteListResponseSchema,
  HouseholdInviteRevokeResponseSchema,
  HouseholdLeaveResponseSchema,
  HouseholdMemberListResponseSchema,
  HouseholdMemberRemoveResponseSchema,
  HouseholdResponseSchema,
  HouseholdUpdateRequestSchema,
  MyHouseholdResponseSchema,
  type HouseholdCreateRequest,
  type HouseholdInviteAcceptRequest,
  type HouseholdInviteCreatedResponse,
  type HouseholdInviteCreateRequest,
  type HouseholdInviteListResponse,
  type HouseholdInviteRevokeResponse,
  type HouseholdLeaveResponse,
  type HouseholdMemberListResponse,
  type HouseholdMemberRemoveResponse,
  type HouseholdResponse,
  type HouseholdUpdateRequest,
  type MyHouseholdResponse,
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../shared/auth/auth.decorators.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { HouseholdService } from './household.service.js';
import { InviteService } from './invite.service.js';

@ApiTags('households')
@ApiBearerAuth()
@Controller('api/households')
export class HouseholdController {
  constructor(
    private readonly households: HouseholdService,
    private readonly invites: InviteService,
  ) {}

  @Post()
  @ContractResponse(HouseholdResponseSchema, { status: 201 })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: HouseholdCreateRequestSchema })
    body: HouseholdCreateRequest,
  ): Promise<HouseholdResponse> {
    return this.households.create(user.id, body.name);
  }

  @Get('me')
  @ContractResponse(MyHouseholdResponseSchema)
  getMine(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MyHouseholdResponse> {
    return this.households.getMine(user.id);
  }

  @Post('invites/accept')
  @HttpCode(200)
  @ContractResponse(MyHouseholdResponseSchema)
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: HouseholdInviteAcceptRequestSchema })
    body: HouseholdInviteAcceptRequest,
  ): Promise<MyHouseholdResponse> {
    return this.invites.accept(user.id, body.token);
  }

  @Patch(':id')
  @ContractResponse(HouseholdResponseSchema)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: HouseholdUpdateRequestSchema })
    body: HouseholdUpdateRequest,
  ): Promise<HouseholdResponse> {
    return this.households.rename(user.id, id, body.name);
  }

  @Get(':id/members')
  @ContractResponse(HouseholdMemberListResponseSchema)
  listMembers(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<HouseholdMemberListResponse> {
    return this.households.listMembers(user.id, id);
  }

  @Get(':id/invites')
  @ContractResponse(HouseholdInviteListResponseSchema)
  listInvites(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<HouseholdInviteListResponse> {
    return this.invites.list(user.id, id);
  }

  @Post(':id/invites')
  @ContractResponse(HouseholdInviteCreatedResponseSchema, { status: 201 })
  invite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body({ schema: HouseholdInviteCreateRequestSchema })
    body: HouseholdInviteCreateRequest,
  ): Promise<HouseholdInviteCreatedResponse> {
    return this.invites.create(user.id, id, body.email);
  }

  @Delete(':id/invites/:inviteId')
  @ContractResponse(HouseholdInviteRevokeResponseSchema)
  revoke(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('inviteId') inviteId: string,
  ): Promise<HouseholdInviteRevokeResponse> {
    return this.invites.revoke(user.id, id, inviteId);
  }

  @Delete(':id/members/:userId')
  @ContractResponse(HouseholdMemberRemoveResponseSchema)
  removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('userId') userId: string,
  ): Promise<HouseholdMemberRemoveResponse> {
    return this.households.removeMember(user.id, id, userId);
  }

  @Post(':id/leave')
  @HttpCode(200)
  @ContractResponse(HouseholdLeaveResponseSchema)
  leave(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<HouseholdLeaveResponse> {
    return this.households.leave(user.id, id);
  }
}
