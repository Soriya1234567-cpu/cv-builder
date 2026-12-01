import {
  HttpStatus,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { hashToken } from '../common/crypto.js';
import { CodedHttpException } from '../common/api-exception.js';
import { getApiEnv } from '../common/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestWithAuth } from './current-user.decorator.js';

function extractSessionToken(request: RequestWithAuth): string | null {
  const cookieName = getApiEnv().sessionCookieName;
  const cookieToken = request.cookies?.[cookieName];
  if (cookieToken && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const authHeader = request.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    return bearer.length > 0 ? bearer : null;
  }
  return null;
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const rawToken = extractSessionToken(request);

    if (!rawToken) {
      throw new CodedHttpException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Authentication required');
    }

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: {
        user: {
          include: { profile: true },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.user.deletedAt !== null
    ) {
      throw new CodedHttpException(
        HttpStatus.UNAUTHORIZED,
        'SESSION_INVALID',
        'Session is invalid or expired',
      );
    }

    request.auth = {
      sessionId: session.id,
      user: {
        id: session.user.id,
        email: session.user.email,
        fullName: session.user.profile?.fullName ?? null,
        role: session.user.role,
        emailVerifiedAt: session.user.emailVerifiedAt?.toISOString() ?? null,
      },
    };
    return true;
  }
}
