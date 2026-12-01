import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '@cv-builder/types';

export interface AuthenticatedContext {
  user: AuthUser;
  sessionId: string;
}

export interface RequestWithAuth {
  cookies?: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  auth?: AuthenticatedContext;
}

/** Extracts the authenticated user and session ID attached by SessionAuthGuard. */
export const CurrentAuth = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedContext => {
    const request = ctx.switchToHttp().getRequest<RequestWithAuth>();
    if (!request.auth) {
      throw new Error('CurrentAuth used without SessionAuthGuard');
    }
    return request.auth;
  },
);
