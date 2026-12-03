import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import type { ApiErrorPayload } from '@cv-builder/types';

/**
 * Normalizes every API error into a coded JSON envelope and prevents stack traces
 * or internal database errors from leaking to clients.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const rawResponse = exception.getResponse();

      if (
        typeof rawResponse === 'object' &&
        rawResponse !== null &&
        'code' in rawResponse &&
        'message' in rawResponse
      ) {
        response.status(statusCode).json(rawResponse as ApiErrorPayload);
        return;
      }

      const code =
        statusCode === HttpStatus.TOO_MANY_REQUESTS
          ? 'RATE_LIMIT_EXCEEDED'
          : statusCode === HttpStatus.NOT_FOUND
            ? 'NOT_FOUND'
            : statusCode === HttpStatus.UNAUTHORIZED
              ? 'UNAUTHENTICATED'
              : statusCode === HttpStatus.FORBIDDEN
                ? 'FORBIDDEN'
                : 'HTTP_ERROR';

      const message =
        typeof rawResponse === 'string'
          ? rawResponse
          : typeof rawResponse === 'object' &&
              rawResponse !== null &&
              'message' in rawResponse &&
              typeof (rawResponse as { message: unknown }).message === 'string'
            ? (rawResponse as { message: string }).message
            : exception.message || 'Request failed';

      const payload: ApiErrorPayload = { statusCode, code, message };
      response.status(statusCode).json(payload);
      return;
    }

    const errMessage = exception instanceof Error ? exception.message : 'Unknown error';
    const errStack = exception instanceof Error ? exception.stack : undefined;
    this.logger.error(`Unhandled API error: ${errMessage}`, errStack);

    const safePayload: ApiErrorPayload = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    };
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(safePayload);
  }
}
