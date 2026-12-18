import { Module } from '@nestjs/common'
import { AuthorizationModule } from '../authorization/authorization.module'
import { SubscriptionPlanController } from './presentation/controllers/subscription-plan.controller'
import { PlatformAdminGuard } from './presentation/guards/platform-admin.guard'
import { SubscriptionCoreModule } from './subscription-core.module'
import { WorkspaceModule } from '../workspace/workspace.module'
import { WorkspaceBillingController } from './presentation/controllers/workspace-billing.controller'
import {
  GET_WORKSPACE_BILLING,
  GetWorkspaceBilling,
} from './application/get-workspace-billing'

@Module({
  imports: [SubscriptionCoreModule, AuthorizationModule, WorkspaceModule],
  controllers: [SubscriptionPlanController, WorkspaceBillingController],
  providers: [
    PlatformAdminGuard,
    { provide: GET_WORKSPACE_BILLING, useClass: GetWorkspaceBilling },
  ],
  exports: [SubscriptionCoreModule],
})
export class SubscriptionModule {}
