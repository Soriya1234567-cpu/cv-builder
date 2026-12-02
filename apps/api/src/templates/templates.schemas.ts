import { z } from 'zod';

const optionalBoolQuery = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

export const listTemplatesQuerySchema = z.object({
  category: z.string().trim().min(1).max(64).optional(),
  jobLevel: z.enum(['student', 'entry', 'mid', 'senior', 'executive', 'all']).optional(),
  columns: z
    .enum(['1', '2'])
    .transform((val) => Number(val) as 1 | 2)
    .optional(),
  atsCompatible: optionalBoolQuery,
  hasPhoto: optionalBoolQuery,
  pageTarget: z
    .enum(['1', '2'])
    .transform((val) => Number(val) as 1 | 2)
    .optional(),
  languages: z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const items = val
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is 'en' | 'km' => item === 'en' || item === 'km');
      return items.length > 0 ? items : undefined;
    }),
  isPremium: optionalBoolQuery,
  search: z.string().trim().min(1).max(100).optional(),
});

export type ListTemplatesQueryDto = z.infer<typeof listTemplatesQuerySchema>;
