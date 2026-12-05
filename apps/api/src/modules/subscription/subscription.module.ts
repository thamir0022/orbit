import { Module } from '@nestjs/common'
import { AuthorizationModule } from '../authorization/authorization.module'
import { SubscriptionPlanController } from './presentation/controllers/subscription-plan.controller'
import { PlatformAdminGuard } from './presentation/guards/platform-admin.guard'
import { SubscriptionCoreModule } from './subscription-core.module'

@Module({
  imports: [SubscriptionCoreModule, AuthorizationModule],
  controllers: [SubscriptionPlanController],
  providers: [PlatformAdminGuard],
  exports: [SubscriptionCoreModule],
})
export class SubscriptionModule {}
