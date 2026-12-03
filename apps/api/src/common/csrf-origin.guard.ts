import {
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { CodedHttpException } from './api-exception.js';
import { getApiEnv } from './env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const WEBHOOK_PREFIX = '/payments/webhooks/';

function extractOrigin(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

/**
 * Enforces same-origin verification on cookie-authenticated state-changing requests
 * so cross-site forms/fetches cannot trigger CSRF against session cookies.
 */
@Injectable()
export class CsrfOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const method = (req.method || 'GET').toUpperCase();
    if (SAFE_METHODS.has(method)) {
      return true;
    }

    const path = req.originalUrl || req.url || '';
    if (path.startsWith(WEBHOOK_PREFIX)) {
      return true;
    }

    const env = getApiEnv();
    const hasSessionCookie = Boolean(req.cookies?.[env.sessionCookieName]);
    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const rawReferer = typeof req.headers.referer === 'string' ? req.headers.referer : undefined;
    const requestOrigin = extractOrigin(rawOrigin) ?? extractOrigin(rawReferer);

    // Non-browser API clients without Origin/Referer or cookie sessions rely on Bearer/API checks.
    if (!requestOrigin) {
      return true;
    }

    const allowedOrigins = new Set(
      [env.webUrl, env.adminUrl, env.apiUrl]
        .map((url) => extractOrigin(url))
        .filter((origin): origin is string => Boolean(origin)),
    );

    if (hasSessionCookie || rawOrigin) {
      if (!allowedOrigins.has(requestOrigin)) {
        throw new CodedHttpException(
          HttpStatus.FORBIDDEN,
          'CSRF_ORIGIN_DENIED',
          'Cross-origin state-changing request is not allowed',
        );
      }
    }

    return true;
  }
}
