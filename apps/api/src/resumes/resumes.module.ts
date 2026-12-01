import { Module } from '@nestjs/common';
import { GuestDraftController } from './guest-draft.controller.js';
import { GuestDraftService } from './guest-draft.service.js';

@Module({
  controllers: [GuestDraftController],
  providers: [GuestDraftService],
  exports: [GuestDraftService],
})
export class ResumesModule {}
