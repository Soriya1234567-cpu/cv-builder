import { z } from 'zod';

export const createPdfExportSchema = z
  .object({
    templateId: z.string().trim().min(1).max(64).nullish(),
    templateSlug: z.string().trim().min(1).max(64).nullish(),
  })
  .optional()
  .default({});

export type CreatePdfExportDto = z.infer<typeof createPdfExportSchema>;
