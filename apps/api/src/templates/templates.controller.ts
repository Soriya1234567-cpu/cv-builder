import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import type { ListTemplatesResponse, TemplateDetailResponse } from '@cv-builder/types';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { listTemplatesQuerySchema, type ListTemplatesQueryDto } from './templates.schemas.js';
import { TemplatesService } from './templates.service.js';

@Controller('templates')
export class TemplatesController {
  constructor(@Inject(TemplatesService) private readonly templatesService: TemplatesService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listTemplatesQuerySchema)) query: ListTemplatesQueryDto,
  ): Promise<ListTemplatesResponse> {
    return this.templatesService.list(query);
  }

  @Get(':slug')
  async getBySlug(@Param('slug') slug: string): Promise<TemplateDetailResponse> {
    return { template: await this.templatesService.getBySlug(slug) };
  }
}
