import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  ListTemplatesResponse,
  SupportedLocale,
  TemplateCatalogItem,
} from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListTemplatesQueryDto } from './templates.schemas.js';

type TemplateWithRelations = Prisma.TemplateGetPayload<{
  include: {
    category: true;
    tags: true;
    versions: {
      where: { isActive: true };
      orderBy: { createdAt: 'desc' };
      take: 1;
    };
  };
}>;

@Injectable()
export class TemplatesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private toCatalogItem(row: TemplateWithRelations): TemplateCatalogItem {
    const languages: SupportedLocale[] = [];
    if (row.supportsEnglish) languages.push('en');
    if (row.supportsKhmer) languages.push('km');

    const activeVersion = row.versions[0];
    return {
      id: row.id,
      slug: row.slug,
      nameEn: row.nameEn,
      nameKm: row.nameKm,
      descriptionEn: row.descriptionEn,
      descriptionKm: row.descriptionKm,
      category: row.category
        ? {
            slug: row.category.slug,
            nameEn: row.category.nameEn,
            nameKm: row.category.nameKm,
          }
        : null,
      industry: row.industry,
      jobLevel: row.jobLevel,
      style: row.style,
      columns: row.columns === 2 ? 2 : 1,
      pageTarget: row.recommendedPages === 2 ? 2 : 1,
      atsCompatible: row.isAtsFriendly,
      hasPhoto: row.supportsPhoto,
      languages,
      isPremium: row.isPremium,
      priceCents: row.priceCents,
      isPublished: row.isPublished,
      engineKey: activeVersion?.engineKey ?? row.slug,
      tags: row.tags.map((tag) => tag.slug),
      thumbnailUrl: row.thumbnailUrl,
      layoutConfig:
        activeVersion?.layoutConfig && typeof activeVersion.layoutConfig === 'object'
          ? (activeVersion.layoutConfig as Record<string, unknown>)
          : null,
    };
  }

  async list(query: ListTemplatesQueryDto): Promise<ListTemplatesResponse> {
    const where: Prisma.TemplateWhereInput = {
      isPublished: true,
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.jobLevel && query.jobLevel !== 'all'
        ? { jobLevel: { in: [query.jobLevel, 'all'] } }
        : {}),
      ...(query.columns !== undefined ? { columns: query.columns } : {}),
      ...(query.atsCompatible !== undefined ? { isAtsFriendly: query.atsCompatible } : {}),
      ...(query.hasPhoto !== undefined ? { supportsPhoto: query.hasPhoto } : {}),
      ...(query.pageTarget !== undefined ? { recommendedPages: query.pageTarget } : {}),
      ...(query.isPremium !== undefined ? { isPremium: query.isPremium } : {}),
      ...(query.languages?.includes('en') ? { supportsEnglish: true } : {}),
      ...(query.languages?.includes('km') ? { supportsKhmer: true } : {}),
      ...(query.search
        ? {
            OR: [
              { nameEn: { contains: query.search, mode: 'insensitive' } },
              { nameKm: { contains: query.search, mode: 'insensitive' } },
              { descriptionEn: { contains: query.search, mode: 'insensitive' } },
              { industry: { contains: query.search, mode: 'insensitive' } },
              { style: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, categories] = await Promise.all([
      this.prisma.template.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
        include: {
          category: true,
          tags: true,
          versions: {
            where: { isActive: true },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      }),
      this.prisma.templateCategory.findMany({
        orderBy: { sortOrder: 'asc' },
        select: { slug: true, nameEn: true, nameKm: true },
      }),
    ]);

    const templates = rows.map((row) => this.toCatalogItem(row));
    return {
      templates,
      categories,
      total: templates.length,
    };
  }

  async getBySlug(slug: string): Promise<TemplateCatalogItem> {
    const row = await this.prisma.template.findFirst({
      where: { slug, isPublished: true },
      include: {
        category: true,
        tags: true,
        versions: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!row) {
      throw new CodedHttpException(HttpStatus.NOT_FOUND, 'TEMPLATE_NOT_FOUND', 'Template not found');
    }
    return this.toCatalogItem(row);
  }
}
