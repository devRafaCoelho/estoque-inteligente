import {
  ForgotPasswordRequestSchema,
  ForgotPasswordResponseSchema,
  ResetPasswordRequestSchema,
  ResetPasswordResponseSchema,
  type ForgotPasswordRequest,
  type ForgotPasswordResponse,
  type ResetPasswordRequest,
  type ResetPasswordResponse,
  LoginRequestSchema,
  RegisterRequestSchema,
  SessionResponseSchema,
  UserResponseSchema,
  type LoginRequest,
  type RegisterRequest,
  type SessionResponse,
  type UserResponse,
} from '@estoque/contracts';
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  Public,
  type AuthenticatedUser,
} from '../../shared/auth/auth.decorators.js';
import { ContractResponse } from '../../shared/openapi/openapi.js';
import { AuthService } from './auth.service.js';
import { PasswordResetService } from './password-reset.service.js';

@ApiTags('auth')
@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly resets: PasswordResetService,
  ) {}

  @Public()
  @Post('register')
  @ContractResponse(SessionResponseSchema, { status: 201 })
  register(
    @Body({ schema: RegisterRequestSchema }) body: RegisterRequest,
  ): Promise<SessionResponse> {
    return this.auth.register(body);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ContractResponse(SessionResponseSchema)
  login(
    @Body({ schema: LoginRequestSchema }) body: LoginRequest,
  ): Promise<SessionResponse> {
    return this.auth.login(body);
  }

  @ApiBearerAuth()
  @Get('me')
  @ContractResponse(UserResponseSchema)
  async me(@CurrentUser() user: AuthenticatedUser): Promise<UserResponse> {
    return { user: await this.auth.me(user.id) };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ContractResponse(ForgotPasswordResponseSchema)
  forgotPassword(
    @Body({ schema: ForgotPasswordRequestSchema }) body: ForgotPasswordRequest,
  ): Promise<ForgotPasswordResponse> {
    return this.resets.request(body.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ContractResponse(ResetPasswordResponseSchema)
  resetPassword(
    @Body({ schema: ResetPasswordRequestSchema }) body: ResetPasswordRequest,
  ): Promise<ResetPasswordResponse> {
    return this.resets.reset(body);
  }
}
