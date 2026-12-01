import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { ResumeDocument, ResumeThemeConfig } from '@cv-builder/resume-schema';
import type {
  AutosaveResumeResponse,
  CreateResumeVersionResponse,
  ListResumesResponse,
  ListResumeVersionsResponse,
  ResumeResponse,
} from '@cv-builder/types';
import { CurrentAuth, type AuthenticatedContext } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session.guard.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import {
  autosaveResumeSchema,
  createResumeSchema,
  reorderSectionsSchema,
  saveVersionSchema,
  updateResumeSchema,
  updateSectionSchema,
  type AutosaveResumeDto,
  type CreateResumeDto,
  type ReorderSectionsDto,
  type SaveVersionDto,
  type UpdateResumeDto,
  type UpdateSectionDto,
} from './resumes.schemas.js';
import { ResumesService } from './resumes.service.js';

function getRequestMeta(req: Request): RequestMeta {
  const userAgentHeader = req.headers['user-agent'];
  return {
    ipAddress: req.ip,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : undefined,
  };
}

@Controller('resumes')
@UseGuards(SessionAuthGuard)
export class ResumesController {
  constructor(@Inject(ResumesService) private readonly resumesService: ResumesService) {}

  @Get()
  async list(@CurrentAuth() auth: AuthenticatedContext): Promise<ListResumesResponse> {
    return { resumes: await this.resumesService.list(auth.user.id) };
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthenticatedContext,
    @Body(new ZodValidationPipe(createResumeSchema)) dto: CreateResumeDto,
    @Req() req: Request,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return { resume: await this.resumesService.create(auth.user.id, dto, getRequestMeta(req)) };
  }

  @Get(':id')
  async getById(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return { resume: await this.resumesService.getById(auth.user.id, id) };
  }

  @Patch(':id')
  async update(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateResumeSchema)) dto: UpdateResumeDto,
    @Req() req: Request,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return { resume: await this.resumesService.update(auth.user.id, id, dto, getRequestMeta(req)) };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.resumesService.remove(auth.user.id, id, getRequestMeta(req));
  }

  @Put(':id/autosave')
  async autosave(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(autosaveResumeSchema)) dto: AutosaveResumeDto,
  ): Promise<AutosaveResumeResponse> {
    return this.resumesService.autosave(auth.user.id, id, dto);
  }

  @Patch(':id/sections/reorder')
  async reorderSections(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reorderSectionsSchema)) dto: ReorderSectionsDto,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return { resume: await this.resumesService.reorderSections(auth.user.id, id, dto.sectionIds) };
  }

  @Patch(':id/sections/:sectionId')
  async updateSection(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Param('sectionId') sectionId: string,
    @Body(new ZodValidationPipe(updateSectionSchema)) dto: UpdateSectionDto,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return {
      resume: await this.resumesService.updateSection(auth.user.id, id, sectionId, dto),
    };
  }

  @Post(':id/sections/:sectionId/duplicate')
  async duplicateSection(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Param('sectionId') sectionId: string,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return {
      resume: await this.resumesService.duplicateSection(auth.user.id, id, sectionId),
    };
  }

  @Delete(':id/sections/:sectionId')
  async deleteSection(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Param('sectionId') sectionId: string,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return {
      resume: await this.resumesService.deleteSection(auth.user.id, id, sectionId),
    };
  }

  @Get(':id/versions')
  async listVersions(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
  ): Promise<ListResumeVersionsResponse> {
    return { versions: await this.resumesService.listVersions(auth.user.id, id) };
  }

  @Post(':id/versions')
  async saveVersion(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(saveVersionSchema)) dto: SaveVersionDto,
    @Req() req: Request,
  ): Promise<CreateResumeVersionResponse> {
    return {
      version: await this.resumesService.saveVersion(
        auth.user.id,
        id,
        dto.label,
        getRequestMeta(req),
      ),
    };
  }

  @Post(':id/versions/:versionId/restore')
  async restoreVersion(
    @CurrentAuth() auth: AuthenticatedContext,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Req() req: Request,
  ): Promise<ResumeResponse<ResumeDocument, ResumeThemeConfig>> {
    return {
      resume: await this.resumesService.restoreVersion(
        auth.user.id,
        id,
        versionId,
        getRequestMeta(req),
      ),
    };
  }
}
