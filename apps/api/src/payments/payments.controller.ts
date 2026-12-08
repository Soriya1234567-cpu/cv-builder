import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import type {
  BillingEntitlementsResponse,
  KhqrCheckoutResponse,
  KhqrWebhookAckResponse,
  ListBillingHistoryResponse,
  ListBillingPlansResponse,
  PaymentSummary,
} from '@cv-builder/types';
import { CurrentAuth, type AuthenticatedContext } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session.guard.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { EntitlementsService } from './entitlements.service.js';
import {
  createCheckoutSchema,
  khqrWebhookSchema,
  sandboxConfirmSchema,
  type CreateCheckoutDto,
  type KhqrWebhookDto,
  type SandboxConfirmDto,
} from './payments.schemas.js';
import { PaymentsService } from './payments.service.js';

interface RequestWithRawBody extends Request {
  rawBody?: Buffer;
}

function getRequestMeta(req: Request): RequestMeta {
  const userAgentHeader = req.headers['user-agent'];
  return {
    ipAddress: req.ip,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : undefined,
  };
}

@Controller('payments')
export class PaymentsController {
  constructor(
    @Inject(PaymentsService) private readonly paymentsService: PaymentsService,
    @Inject(EntitlementsService) private readonly entitlementsService: EntitlementsService,
  ) {}

  @Get('plans')
  listPlans(): ListBillingPlansResponse {
    return { plans: this.paymentsService.getPlans() };
  }

  @Post('checkout')
  @UseGuards(SessionAuthGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async createCheckout(
    @CurrentAuth() auth: AuthenticatedContext,
    @Body(new ZodValidationPipe(createCheckoutSchema)) dto: CreateCheckoutDto,
    @Req() req: Request,
  ): Promise<KhqrCheckoutResponse> {
    return this.paymentsService.createCheckout(auth.user.id, dto, getRequestMeta(req));
  }

  @Get('entitlements')
  @UseGuards(SessionAuthGuard)
  async getEntitlements(
    @CurrentAuth() auth: AuthenticatedContext,
  ): Promise<BillingEntitlementsResponse> {
    return this.entitlementsService.getUserEntitlements(auth.user.id);
  }

  @Get('history')
  @UseGuards(SessionAuthGuard)
  async getHistory(
    @CurrentAuth() auth: AuthenticatedContext,
  ): Promise<ListBillingHistoryResponse> {
    return this.paymentsService.getBillingHistory(auth.user.id);
  }

  @Get(':id')
  @UseGuards(SessionAuthGuard)
  async getPayment(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<{ payment: PaymentSummary }> {
    return { payment: await this.paymentsService.getPaymentStatus(auth.user.id, id, getRequestMeta(req)) };
  }

  @Post(':id/sandbox-confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async sandboxConfirm(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(sandboxConfirmSchema)) dto: SandboxConfirmDto,
    @Req() req: Request,
  ): Promise<KhqrWebhookAckResponse> {
    return this.paymentsService.simulateSandboxConfirm(
      auth.user.id,
      id,
      dto.status,
      getRequestMeta(req),
    );
  }

  @Post('webhooks/khqr')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async handleKhqrWebhook(
    @Body(new ZodValidationPipe(khqrWebhookSchema)) dto: KhqrWebhookDto,
    @Headers('x-khqr-signature') signature: string | undefined,
    @Req() req: RequestWithRawBody,
  ): Promise<KhqrWebhookAckResponse> {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? dto);
    return this.paymentsService.handleKhqrWebhook(dto, rawBody, signature, getRequestMeta(req));
  }
}
