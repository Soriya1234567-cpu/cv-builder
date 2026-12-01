import { z } from 'zod';

const localeSchema = z.enum(['en', 'km']);
const statusSchema = z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']);

export const createResumeSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  locale: localeSchema.optional(),
  templateId: z.string().trim().min(1).max(64).nullish(),
  document: z.record(z.unknown()).optional(),
  themeConfig: z.record(z.unknown()).optional(),
});

export const updateResumeSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    locale: localeSchema.optional(),
    status: statusSchema.optional(),
    templateId: z.string().trim().min(1).max(64).nullish(),
    document: z.record(z.unknown()).optional(),
    themeConfig: z.record(z.unknown()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const autosaveResumeSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    locale: localeSchema.optional(),
    document: z.record(z.unknown()).optional(),
    themeConfig: z.record(z.unknown()).optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.locale !== undefined ||
      data.document !== undefined ||
      data.themeConfig !== undefined,
    { message: 'At least one autosave field must be provided' },
  );

export const reorderSectionsSchema = z.object({
  sectionIds: z.array(z.string().trim().min(1)).min(1),
});

export const updateSectionSchema = z
  .object({
    label: z.string().trim().min(1).max(100).optional(),
    visible: z.boolean().optional(),
  })
  .refine((data) => data.label !== undefined || data.visible !== undefined, {
    message: 'label or visible must be provided',
  });

export const saveVersionSchema = z.object({
  label: z.string().trim().min(1).max(120).optional(),
});

export type CreateResumeDto = z.infer<typeof createResumeSchema>;
export type UpdateResumeDto = z.infer<typeof updateResumeSchema>;
export type AutosaveResumeDto = z.infer<typeof autosaveResumeSchema>;
export type ReorderSectionsDto = z.infer<typeof reorderSectionsSchema>;
export type UpdateSectionDto = z.infer<typeof updateSectionSchema>;
export type SaveVersionDto = z.infer<typeof saveVersionSchema>;
