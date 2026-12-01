import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type {
  AuthMeResponse,
  ForgotPasswordResponse,
  LoginResponse,
  RegisterResponse,
  ResetPasswordResponse,
  VerifyEmailResponse,
} from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { getApiEnv } from '../common/env.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  type ForgotPasswordDto,
  type LoginDto,
  type RegisterDto,
  type ResetPasswordDto,
  type VerifyEmailDto,
} from './auth.schemas.js';
import { AuthService, type RequestMeta } from './auth.service.js';
import { CurrentAuth, type AuthenticatedContext } from './current-user.decorator.js';
import { SessionAuthGuard } from './session.guard.js';

function getRequestMeta(req: Request): RequestMeta {
  const userAgentHeader = req.headers['user-agent'];
  return {
    ipAddress: req.ip,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : undefined,
  };
}

function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  const env = getApiEnv();
  res.cookie(env.sessionCookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
    expires: expiresAt,
  });
}

function clearSessionCookie(res: Response): void {
  const env = getApiEnv();
  res.clearCookie(env.sessionCookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  });
}

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async register(
    @Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto,
    @Req() req: Request,
  ): Promise<RegisterResponse> {
    return this.authService.register(dto, getRequestMeta(req));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    const result = await this.authService.login(dto, getRequestMeta(req));
    setSessionCookie(res, result.sessionToken, result.expiresAt);
    return result.response;
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@CurrentAuth() auth: AuthenticatedContext): AuthMeResponse {
    return { user: auth.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionAuthGuard)
  async logout(
    @CurrentAuth() auth: AuthenticatedContext,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(auth.sessionId, auth.user.id, getRequestMeta(req));
    clearSessionCookie(res);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) dto: VerifyEmailDto,
    @Req() req: Request,
  ): Promise<VerifyEmailResponse> {
    return this.authService.verifyEmail(dto.token, getRequestMeta(req));
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordDto,
    @Req() req: Request,
  ): Promise<ForgotPasswordResponse> {
    return this.authService.forgotPassword(dto.email, getRequestMeta(req));
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordDto,
    @Req() req: Request,
  ): Promise<ResetPasswordResponse> {
    return this.authService.resetPassword(dto.token, dto.password, getRequestMeta(req));
  }

  @Delete('account')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionAuthGuard)
  async deleteAccount(
    @CurrentAuth() auth: AuthenticatedContext,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.deleteAccount(auth.user.id, getRequestMeta(req));
    clearSessionCookie(res);
  }

  @Get('google')
  googleRedirect(@Res() res: Response): void {
    const env = getApiEnv();
    if (!env.googleClientId || !env.googleClientSecret) {
      throw new CodedHttpException(
        HttpStatus.NOT_IMPLEMENTED,
        'GOOGLE_AUTH_NOT_CONFIGURED',
        'Google OAuth is not configured yet',
      );
    }

    const params = new URLSearchParams({
      client_id: env.googleClientId,
      redirect_uri: `${env.apiUrl}/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'online',
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }
}
