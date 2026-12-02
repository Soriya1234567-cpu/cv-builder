import { HttpStatus, type PipeTransform } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';
import { CodedHttpException } from './api-exception.js';

/** Validates incoming request payloads against a Zod schema and returns coded 400 errors. */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T, ZodTypeDef, unknown>) {}

  transform(value: unknown): T {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const details: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || '_root';
        details[key] = details[key] ?? [];
        details[key].push(issue.message);
      }
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'Validation failed',
        details,
      );
    }
    return parsed.data;
  }
}
