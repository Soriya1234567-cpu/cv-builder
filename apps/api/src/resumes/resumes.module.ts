import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { GuestDraftController } from './guest-draft.controller.js';
import { GuestDraftService } from './guest-draft.service.js';
import { ResumesController } from './resumes.controller.js';
import { ResumesService } from './resumes.service.js';

@Module({
  imports: [AuthModule],
  // Register GuestDraftController first so /resumes/guest-draft matches before /resumes/:id.
  controllers: [GuestDraftController, ResumesController],
  providers: [GuestDraftService, ResumesService],
  exports: [GuestDraftService, ResumesService],
})
export class ResumesModule {}
