import { z } from 'zod';

export const createCheckoutSchema = z
  .object({
    purpose: z.enum(['SUBSCRIPTION', 'TEMPLATE_PURCHASE', 'EXPORT_PURCHASE']),
    provider: z.enum(['KHQR', 'MANUAL', 'STRIPE']).optional(),
    templateId: z.string().trim().min(1).max(64).optional(),
    templateSlug: z.string().trim().min(1).max(64).optional(),
    resumeId: z.string().trim().min(1).max(64).optional(),
    planCode: z.enum(['pro-monthly', 'pro-yearly', 'starter-10']).optional(),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.purpose === 'SUBSCRIPTION' && !data.planCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['planCode'],
        message: 'planCode is required for SUBSCRIPTION checkout',
      });
    }
    if (data.purpose === 'TEMPLATE_PURCHASE' && !data.templateId && !data.templateSlug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['templateId'],
        message: 'templateId or templateSlug is required for TEMPLATE_PURCHASE',
      });
    }
    if (data.purpose === 'EXPORT_PURCHASE' && !data.resumeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['resumeId'],
        message: 'resumeId is required for EXPORT_PURCHASE',
      });
    }
  });

export const khqrWebhookSchema = z
  .object({
    eventId: z.string().trim().min(1).max(120).optional(),
    providerTxnId: z.string().trim().min(1).max(120).optional(),
    paymentId: z.string().trim().min(1).max(64).optional(),
    status: z.enum(['PAID', 'FAILED', 'EXPIRED']),
    amountCents: z.number().int().positive().optional(),
    paidAt: z.string().datetime().optional(),
  })
  .refine((data) => Boolean(data.providerTxnId || data.paymentId), {
    message: 'providerTxnId or paymentId is required',
  });

export const sandboxConfirmSchema = z.object({
  status: z.enum(['PAID', 'FAILED', 'EXPIRED']).default('PAID'),
});

export type CreateCheckoutDto = z.infer<typeof createCheckoutSchema>;
export type KhqrWebhookDto = z.infer<typeof khqrWebhookSchema>;
export type SandboxConfirmDto = z.infer<typeof sandboxConfirmSchema>;
