import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EntitlementsService } from './entitlements.service.js';
import { KhqrGatewayAdapter } from './khqr.gateway.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PaymentsController],
  providers: [KhqrGatewayAdapter, EntitlementsService, PaymentsService],
  exports: [EntitlementsService, PaymentsService],
})
export class PaymentsModule {}
