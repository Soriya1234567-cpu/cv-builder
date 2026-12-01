import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiErrorPayload } from '@cv-builder/types';

/** HTTP exception carrying a machine-readable code for frontend i18n mapping. */
export class CodedHttpException extends HttpException {
  constructor(
    statusCode: HttpStatus,
    code: string,
    message: string,
    details?: Record<string, string[]>,
  ) {
    const payload: ApiErrorPayload = {
      statusCode,
      code,
      message,
      ...(details ? { details } : {}),
    };
    super(payload, statusCode);
  }
}
