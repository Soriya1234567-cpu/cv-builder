import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { PdfExportJobResponse } from '@cv-builder/types';
import { CurrentAuth, type AuthenticatedContext } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session.guard.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { createPdfExportSchema, type CreatePdfExportDto } from './exports.schemas.js';
import { ExportsService } from './exports.service.js';

function getRequestMeta(req: Request): RequestMeta {
  const userAgentHeader = req.headers['user-agent'];
  return {
    ipAddress: req.ip,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : undefined,
  };
}

@Controller()
@UseGuards(SessionAuthGuard)
export class ExportsController {
  constructor(@Inject(ExportsService) private readonly exportsService: ExportsService) {}

  @Post('resumes/:id/export/pdf')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async createPdfExport(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') resumeId: string,
    @Body(new ZodValidationPipe(createPdfExportSchema)) dto: CreatePdfExportDto,
    @Req() req: Request,
  ): Promise<PdfExportJobResponse> {
    return this.exportsService.createPdfExport(auth.user.id, resumeId, dto, getRequestMeta(req));
  }

  @Get('resumes/:id/exports')
  async listResumeExports(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') resumeId: string,
  ): Promise<{ exports: PdfExportJobResponse[] }> {
    return { exports: await this.exportsService.listResumeExports(auth.user.id, resumeId) };
  }

  @Get('exports/:downloadId')
  async getExportStatus(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('downloadId') downloadId: string,
  ): Promise<PdfExportJobResponse> {
    return this.exportsService.getExportStatus(auth.user.id, downloadId);
  }

  @Get('exports/:downloadId/file')
  async downloadExportFile(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('downloadId') downloadId: string,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, filename } = await this.exportsService.getExportFile(auth.user.id, downloadId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.byteLength));
    res.send(buffer);
  }
}
