import { timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import type {
  AuthMeResponse,
  ForgotPasswordResponse,
  LoginResponse,
  RegisterResponse,
  ResetPasswordResponse,
  VerifyEmailResponse,
} from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { generateOpaqueToken } from '../common/crypto.js';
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

const OAUTH_STATE_COOKIE = 'cvb_google_oauth';

interface OAuthStatePayload {
  state: string;
  guestToken?: string;
  redirectPath: string;
}

function sanitizeRedirectPath(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw;
}

function getSessionCookieOptions(): CookieOptions {
  const env = getApiEnv();
  const isCrossSiteHttps =
    env.webUrl.startsWith('https://') ||
    env.adminUrl.startsWith('https://') ||
    env.apiUrl.startsWith('https://');
  return {
    httpOnly: true,
    sameSite: isCrossSiteHttps ? 'none' : 'lax',
    secure: isCrossSiteHttps || env.nodeEnv === 'production',
    path: '/',
  };
}

function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  const env = getApiEnv();
  res.cookie(env.sessionCookieName, token, {
    ...getSessionCookieOptions(),
    expires: expiresAt,
  });
}

function clearSessionCookie(res: Response): void {
  const env = getApiEnv();
  res.clearCookie(env.sessionCookieName, getSessionCookieOptions());
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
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
  googleRedirect(
    @Req() req: Request,
    @Res() res: Response,
    @Query('guestToken') guestToken?: string,
    @Query('redirect') redirect?: string,
  ): void {
    const env = getApiEnv();
    if (!env.googleClientId || !env.googleClientSecret) {
      const acceptsJson = (req.headers.accept ?? '').includes('application/json');
      if (acceptsJson) {
        throw new CodedHttpException(
          HttpStatus.NOT_IMPLEMENTED,
          'GOOGLE_AUTH_NOT_CONFIGURED',
          'Google OAuth is not configured yet',
        );
      }
      res.redirect(`${env.webUrl}/login?error=GOOGLE_AUTH_NOT_CONFIGURED`);
      return;
    }

    const state = generateOpaqueToken();
    const statePayload: OAuthStatePayload = {
      state,
      guestToken: typeof guestToken === 'string' && guestToken.trim() ? guestToken.trim() : undefined,
      redirectPath: sanitizeRedirectPath(redirect),
    };

    res.cookie(OAUTH_STATE_COOKIE, JSON.stringify(statePayload), {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.apiUrl.startsWith('https://') || env.nodeEnv === 'production',
      path: '/auth/google',
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: env.googleClientId,
      redirect_uri: `${env.apiUrl}/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'online',
      prompt: 'select_account',
      state,
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }

  @Get('google/callback')
  async googleCallback(
    @Req() req: Request,
    @Res() res: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') oauthError?: string,
  ): Promise<void> {
    const env = getApiEnv();
    const rawCookie = typeof req.cookies?.[OAUTH_STATE_COOKIE] === 'string'
      ? req.cookies[OAUTH_STATE_COOKIE]
      : '';
    res.clearCookie(OAUTH_STATE_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.apiUrl.startsWith('https://') || env.nodeEnv === 'production',
      path: '/auth/google',
    });

    const failRedirect = `${env.webUrl}/login?error=GOOGLE_AUTH_FAILED`;
    if (oauthError || !code || !state || !rawCookie || !env.googleClientId || !env.googleClientSecret) {
      res.redirect(failRedirect);
      return;
    }

    let parsedState: OAuthStatePayload;
    try {
      parsedState = JSON.parse(rawCookie) as OAuthStatePayload;
    } catch {
      res.redirect(failRedirect);
      return;
    }

    if (!parsedState?.state || !safeEqualStrings(parsedState.state, state)) {
      res.redirect(failRedirect);
      return;
    }

    try {
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: env.googleClientId,
          client_secret: env.googleClientSecret,
          redirect_uri: `${env.apiUrl}/auth/google/callback`,
          grant_type: 'authorization_code',
        }),
      });
      if (!tokenResponse.ok) {
        res.redirect(failRedirect);
        return;
      }

      const tokenJson = (await tokenResponse.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        res.redirect(failRedirect);
        return;
      }

      const userInfoResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userInfoResponse.ok) {
        res.redirect(failRedirect);
        return;
      }

      const profile = (await userInfoResponse.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
      };
      if (!profile.sub || !profile.email) {
        res.redirect(failRedirect);
        return;
      }

      const result = await this.authService.loginWithGoogle(
        {
          googleId: profile.sub,
          email: profile.email,
          fullName: profile.name,
          emailVerified: profile.email_verified,
          guestToken: parsedState.guestToken,
        },
        getRequestMeta(req),
      );

      setSessionCookie(res, result.sessionToken, result.expiresAt);
      res.redirect(`${env.webUrl}${sanitizeRedirectPath(parsedState.redirectPath)}`);
    } catch {
      res.redirect(failRedirect);
    }
  }
}
