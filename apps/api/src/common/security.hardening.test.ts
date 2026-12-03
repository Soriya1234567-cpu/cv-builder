import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { CodedHttpException } from './api-exception.js';
import { AllExceptionsFilter } from './all-exceptions.filter.js';
import { CsrfOriginGuard } from './csrf-origin.guard.js';

describe('API Launch Security Hardening', () => {
  it('normalizes exceptions and strips stack traces or internal DB details from 500 errors', () => {
    const filter = new AllExceptionsFilter();
    let capturedStatus = 0;
    let capturedBody: Record<string, unknown> = {};

    const makeHost = () => ({
      switchToHttp: () => ({
        getResponse: () => ({
          status: (code: number) => {
            capturedStatus = code;
            return {
              json: (body: Record<string, unknown>) => {
                capturedBody = body;
              },
            };
          },
        }),
      }),
    });

    // Preserves CodedHttpException envelope
    filter.catch(
      new CodedHttpException(HttpStatus.PAYMENT_REQUIRED, 'PREMIUM_TEMPLATE_PAYMENT_REQUIRED', 'Pay first'),
      makeHost() as never,
    );
    assert.equal(capturedStatus, 402);
    assert.equal(capturedBody?.code, 'PREMIUM_TEMPLATE_PAYMENT_REQUIRED');

    // Maps ThrottlerException to 429 RATE_LIMIT_EXCEEDED
    filter.catch(new ThrottlerException(), makeHost() as never);
    assert.equal(capturedStatus, 429);
    assert.equal(capturedBody?.code, 'RATE_LIMIT_EXCEEDED');

    // Maps standard NotFoundException
    filter.catch(new NotFoundException('Missing route'), makeHost() as never);
    assert.equal(capturedStatus, 404);
    assert.equal(capturedBody?.code, 'NOT_FOUND');

    // Strips internal secrets/stack traces on unexpected Error
    filter.catch(
      new Error('prisma P1001 postgres://secret_pass@db.internal:5432'),
      makeHost() as never,
    );
    assert.equal(capturedStatus, 500);
    assert.equal(capturedBody?.code, 'INTERNAL_SERVER_ERROR');
    assert.equal(capturedBody?.message, 'An unexpected error occurred');
    assert.equal(JSON.stringify(capturedBody).includes('secret_pass'), false);
    assert.equal('stack' in capturedBody, false);
  });

  it('enforces CSRF same-origin verification on cookie-backed mutations while allowing webhooks & safe origins', () => {
    const guard = new CsrfOriginGuard();
    const makeCtx = (req: Record<string, unknown>) => ({
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    });

    // Safe GET always allowed
    assert.equal(
      guard.canActivate(makeCtx({ method: 'GET', headers: { origin: 'https://evil.example' } }) as never),
      true,
    );

    // Allowed web origin on POST
    assert.equal(
      guard.canActivate(
        makeCtx({
          method: 'POST',
          originalUrl: '/resumes',
          cookies: { cvb_session: 'tok' },
          headers: { origin: 'http://localhost:3000' },
        }) as never,
      ),
      true,
    );

    // Allowed admin origin on PATCH
    assert.equal(
      guard.canActivate(
        makeCtx({
          method: 'PATCH',
          originalUrl: '/admin/templates/1',
          cookies: { cvb_session: 'tok' },
          headers: { origin: 'http://localhost:3001' },
        }) as never,
      ),
      true,
    );

    // Cross-origin mutation rejected with 403 CSRF_ORIGIN_DENIED
    assert.throws(
      () =>
        guard.canActivate(
          makeCtx({
            method: 'DELETE',
            originalUrl: '/auth/account',
            cookies: { cvb_session: 'tok' },
            headers: { origin: 'https://evil.example' },
          }) as never,
        ),
      (err: unknown) =>
        err instanceof CodedHttpException &&
        err.getStatus() === 403 &&
        (err.getResponse() as { code?: string }).code === 'CSRF_ORIGIN_DENIED',
    );

    // Webhook endpoint exempt from browser Origin check
    assert.equal(
      guard.canActivate(
        makeCtx({
          method: 'POST',
          originalUrl: '/payments/webhooks/khqr',
          headers: { origin: 'https://bakong-gateway.example' },
        }) as never,
      ),
      true,
    );
  });
});
