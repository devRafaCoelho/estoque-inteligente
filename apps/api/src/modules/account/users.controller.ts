import {
  AccountDeleteResponseSchema,
  PasswordChangeRequestSchema,
  PasswordChangeResponseSchema,
  PreferencesResponseSchema,
  PreferencesUpdateRequestSchema,
  UserResponseSchema,
  UserUpdateRequestSchema,
  type AccountDeleteResponse,
  type PasswordChangeRequest,
  type PasswordChangeResponse,
  type PreferencesResponse,
  type PreferencesUpdateRequest,
  type UserResponse,
  type UserUpdateRequest,
} from '@estoque/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../shared/auth/auth.decorators.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { AccountDeletionService } from './account-deletion.service.js';
import { ProfileService } from './profile.service.js';

@ApiTags('users')
@ApiBearerAuth()
@Controller('api/users/me')
export class UsersController {
  constructor(
    private readonly profile: ProfileService,
    private readonly deletion: AccountDeletionService,
  ) {}

  @Delete()
  @ContractResponse(AccountDeleteResponseSchema)
  remove(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AccountDeleteResponse> {
    return this.deletion.delete(user.id);
  }

  @Patch()
  @ContractResponse(UserResponseSchema)
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: UserUpdateRequestSchema }) body: UserUpdateRequest,
  ): Promise<UserResponse> {
    return { user: await this.profile.update(user.id, body) };
  }

  @Get('preferences')
  @ContractResponse(PreferencesResponseSchema)
  async getPreferences(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PreferencesResponse> {
    return { preferences: await this.profile.getPreferences(user.id) };
  }

  @Patch('preferences')
  @ContractResponse(PreferencesResponseSchema)
  async updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: PreferencesUpdateRequestSchema })
    body: PreferencesUpdateRequest,
  ): Promise<PreferencesResponse> {
    return { preferences: await this.profile.updatePreferences(user.id, body) };
  }

  @Post('password')
  @HttpCode(200)
  @ContractResponse(PasswordChangeResponseSchema)
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: PasswordChangeRequestSchema }) body: PasswordChangeRequest,
  ): Promise<PasswordChangeResponse> {
    return this.profile.changePassword(user.id, body);
  }
}
