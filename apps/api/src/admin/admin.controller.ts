import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type {
  AdminListAuditLogsResponse,
  AdminListPaymentsResponse,
  AdminListSubscriptionsResponse,
  AdminListTemplatesResponse,
  AdminListUsersResponse,
  AdminOverviewResponse,
  AdminTemplateRow,
  AdminUserRow,
} from '@cv-builder/types';
import { CurrentAuth, type AuthenticatedContext } from '../auth/current-user.decorator.js';
import { Roles, RolesGuard } from '../auth/roles.guard.js';
import { SessionAuthGuard } from '../auth/session.guard.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import {
  adminSearchQuerySchema,
  adminUpdateTemplateSchema,
  adminUpdateUserSchema,
  type AdminSearchQueryDto,
  type AdminUpdateTemplateDto,
  type AdminUpdateUserDto,
} from './admin.schemas.js';
import { AdminService } from './admin.service.js';

function getRequestMeta(req: Request): RequestMeta {
  const userAgentHeader = req.headers['user-agent'];
  return {
    ipAddress: req.ip,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : undefined,
  };
}

@Controller('admin')
@UseGuards(SessionAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(@Inject(AdminService) private readonly adminService: AdminService) {}

  @Get('overview')
  async getOverview(): Promise<AdminOverviewResponse> {
    return this.adminService.getOverview();
  }

  @Get('users')
  async listUsers(
    @Query(new ZodValidationPipe(adminSearchQuerySchema)) query: AdminSearchQueryDto,
  ): Promise<AdminListUsersResponse> {
    return { users: await this.adminService.listUsers(query.search) };
  }

  @Patch('users/:id')
  async updateUser(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminUpdateUserSchema)) dto: AdminUpdateUserDto,
    @Req() req: Request,
  ): Promise<{ user: AdminUserRow }> {
    return {
      user: await this.adminService.updateUserRole(auth.user.id, id, dto, getRequestMeta(req)),
    };
  }

  @Get('templates')
  async listTemplates(): Promise<AdminListTemplatesResponse> {
    return { templates: await this.adminService.listTemplates() };
  }

  @Patch('templates/:id')
  async updateTemplate(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminUpdateTemplateSchema)) dto: AdminUpdateTemplateDto,
    @Req() req: Request,
  ): Promise<{ template: AdminTemplateRow }> {
    return {
      template: await this.adminService.updateTemplate(auth.user.id, id, dto, getRequestMeta(req)),
    };
  }

  @Get('payments')
  async listPayments(): Promise<AdminListPaymentsResponse> {
    return { payments: await this.adminService.listPayments() };
  }

  @Get('subscriptions')
  async listSubscriptions(): Promise<AdminListSubscriptionsResponse> {
    return { subscriptions: await this.adminService.listSubscriptions() };
  }

  @Get('audit-logs')
  async listAuditLogs(): Promise<AdminListAuditLogsResponse> {
    return { logs: await this.adminService.listAuditLogs() };
  }
}
