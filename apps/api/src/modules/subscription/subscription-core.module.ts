import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import {
  PROVISION_WORKSPACE_SUBSCRIPTION,
  ProvisionWorkspaceSubscription,
} from './application/provision-workspace-subscription'
import { PlanSeeder } from './application/plan-seeder'
import { SUBSCRIPTION_ENTITLEMENTS } from './application/subscription-entitlement.port'
import { SubscriptionEntitlementService } from './application/subscription-entitlement.service'
import {
  MANAGE_SUBSCRIPTION_PLANS,
  ManageSubscriptionPlans,
} from './application/manage-subscription-plans'
import {
  SubscriptionPlanModel,
  SubscriptionPlanSchema,
} from './infrastructure/persistence/schemas/subscription-plan.schema'
import { SUBSCRIPTION_PLAN_REPOSITORY } from './application/repositories/subscription-plan.repository'
import { MongoSubscriptionPlanRepository } from './infrastructure/persistence/repositories/mongo-subscription-plan.repository'
import {
  WorkspaceSubscriptionModel,
  WorkspaceSubscriptionSchema,
} from './infrastructure/persistence/schemas/workspace-subscription.schema'
import { WORKSPACE_SUBSCRIPTION_REPOSITORY } from './application/repositories/workspace-subscription.repository'
import { MongoWorkspaceSubscriptionRepository } from './infrastructure/persistence/repositories/mongo-workspace-subscription.repository'
import {
  WorkspaceUsageModel,
  WorkspaceUsageSchema,
} from './infrastructure/persistence/schemas/workspace-usage.schema'
import { WORKSPACE_USAGE_REPOSITORY } from './application/repositories/workspace-usage.repository'
import { MongoWorkspaceUsageRepository } from './infrastructure/persistence/repositories/mongo-workspace-usage.repository'
import {
  SubscriptionPaymentModel,
  SubscriptionPaymentSchema,
} from './infrastructure/persistence/schemas/subscription-payment.schema'
import { SUBSCRIPTION_PAYMENT_REPOSITORY } from './application/repositories/subscription-payment.repository'
import { MongoSubscriptionPaymentRepository } from './infrastructure/persistence/repositories/mongo-subscription-payment.repository'
import {
  SubscriptionWebhookModel,
  SubscriptionWebhookSchema,
} from './infrastructure/persistence/schemas/subscription-webhook.schema'
import { SUBSCRIPTION_WEBHOOK_REPOSITORY } from './application/repositories/subscription-webhook.repository'
import { MongoSubscriptionWebhookRepository } from './infrastructure/persistence/repositories/mongo-subscription-webhook.repository'

/** Subscription services and persistence shared by the API and the migration CLI. */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SubscriptionPlanModel.name, schema: SubscriptionPlanSchema },
      {
        name: WorkspaceSubscriptionModel.name,
        schema: WorkspaceSubscriptionSchema,
      },
      { name: WorkspaceUsageModel.name, schema: WorkspaceUsageSchema },
      {
        name: SubscriptionPaymentModel.name,
        schema: SubscriptionPaymentSchema,
      },
      {
        name: SubscriptionWebhookModel.name,
        schema: SubscriptionWebhookSchema,
      },
    ]),
  ],
  providers: [
    {
      provide: SUBSCRIPTION_ENTITLEMENTS,
      useClass: SubscriptionEntitlementService,
    },
    PlanSeeder,
    { provide: MANAGE_SUBSCRIPTION_PLANS, useClass: ManageSubscriptionPlans },
    {
      provide: PROVISION_WORKSPACE_SUBSCRIPTION,
      useClass: ProvisionWorkspaceSubscription,
    },
    {
      provide: SUBSCRIPTION_PLAN_REPOSITORY,
      useClass: MongoSubscriptionPlanRepository,
    },
    {
      provide: WORKSPACE_SUBSCRIPTION_REPOSITORY,
      useClass: MongoWorkspaceSubscriptionRepository,
    },
    {
      provide: WORKSPACE_USAGE_REPOSITORY,
      useClass: MongoWorkspaceUsageRepository,
    },
    {
      provide: SUBSCRIPTION_PAYMENT_REPOSITORY,
      useClass: MongoSubscriptionPaymentRepository,
    },
    {
      provide: SUBSCRIPTION_WEBHOOK_REPOSITORY,
      useClass: MongoSubscriptionWebhookRepository,
    },
  ],
  exports: [
    SUBSCRIPTION_WEBHOOK_REPOSITORY,
    SUBSCRIPTION_PLAN_REPOSITORY,
    SUBSCRIPTION_ENTITLEMENTS,
    PROVISION_WORKSPACE_SUBSCRIPTION,
    MANAGE_SUBSCRIPTION_PLANS,
    PlanSeeder,
  ],
})
export class SubscriptionCoreModule {}
