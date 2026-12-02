import { z } from 'zod';

export const adminUpdateUserSchema = z.object({
  role: z.enum(['USER', 'ADMIN']),
});

export const adminUpdateTemplateSchema = z
  .object({
    isPublished: z.boolean().optional(),
    isPremium: z.boolean().optional(),
    priceCents: z.number().int().min(0).max(500_000).optional(),
  })
  .refine(
    (data) =>
      data.isPublished !== undefined ||
      data.isPremium !== undefined ||
      data.priceCents !== undefined,
    { message: 'At least one template update field is required' },
  );

export const adminSearchQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

export type AdminUpdateUserDto = z.infer<typeof adminUpdateUserSchema>;
export type AdminUpdateTemplateDto = z.infer<typeof adminUpdateTemplateSchema>;
export type AdminSearchQueryDto = z.infer<typeof adminSearchQuerySchema>;
