import { Module } from '@nestjs/common'
import { AppConfigService } from '@/shared/infrastructure/config/services/config.service'
import { PAYMENT_GATEWAY } from './application/payment-gateway.port'
import { ReceivePaymentWebhook } from './application/receive-payment-webhook'
import { RazorpaySandboxGateway } from './infrastructure/razorpay/razorpay-sandbox.gateway'
import { RazorpayWebhookController } from './presentation/controllers/razorpay-webhook.controller'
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

/** Composes workspace billing and its sandbox gateway adapter. */
@Module({
  imports: [SubscriptionCoreModule, AuthorizationModule, WorkspaceModule],
  controllers: [
    SubscriptionPlanController,
    WorkspaceBillingController,
    RazorpayWebhookController,
  ],
  providers: [
    PlatformAdminGuard,
    ReceivePaymentWebhook,
    {
      provide: PAYMENT_GATEWAY,
      inject: [AppConfigService],
      /** Binds the provider at the module boundary rather than inside billing use cases. */
      useFactory: (config: AppConfigService) =>
        new RazorpaySandboxGateway(config.razorpaySandbox),
    },
    { provide: GET_WORKSPACE_BILLING, useClass: GetWorkspaceBilling },
  ],
  exports: [SubscriptionCoreModule],
})
export class SubscriptionModule {}
