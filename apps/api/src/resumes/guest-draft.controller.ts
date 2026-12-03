import { Body, Controller, Get, Headers, HttpStatus, Inject, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { GuestDraftResponse } from '@cv-builder/types';
import { CodedHttpException } from '../common/api-exception.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { guestDraftSaveSchema, type GuestDraftSaveDto } from '../auth/auth.schemas.js';
import { GuestDraftService } from './guest-draft.service.js';

@Controller('resumes/guest-draft')
export class GuestDraftController {
  constructor(@Inject(GuestDraftService) private readonly guestDraftService: GuestDraftService) {}

  @Put()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async saveDraft(
    @Body(new ZodValidationPipe(guestDraftSaveSchema)) dto: GuestDraftSaveDto,
  ): Promise<GuestDraftResponse> {
    return this.guestDraftService.saveDraft(dto);
  }

  @Get()
  async getDraft(
    @Headers('x-guest-token') guestToken?: string,
  ): Promise<GuestDraftResponse & { document: unknown }> {
    if (!guestToken || guestToken.trim().length < 8) {
      throw new CodedHttpException(
        HttpStatus.BAD_REQUEST,
        'GUEST_TOKEN_REQUIRED',
        'x-guest-token header is required',
      );
    }
    return this.guestDraftService.getDraft(guestToken.trim());
  }
}
