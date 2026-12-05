import {
  WorkspaceSubscription,
  type WorkspaceSubscriptionProps,
} from '../../../domain/entities/workspace-subscription.entity'
import type { WorkspaceSubscriptionModel } from '../schemas/workspace-subscription.schema'

export class WorkspaceSubscriptionMapper {
  static toPersistence(
    subscription: WorkspaceSubscription
  ): WorkspaceSubscriptionProps {
    return subscription.toPrimitives()
  }

  static toDomain(doc: WorkspaceSubscriptionModel): WorkspaceSubscription {
    return WorkspaceSubscription.reconstitute({
      id: doc.id.toString(),
      workspaceId: doc.workspaceId.toString(),
      planId: doc.planId.toString(),
      status: doc.status,
      billingInterval: doc.billingInterval,
      currency: doc.currency,
      recurringAmountMinor: doc.recurringAmountMinor,
      provider: doc.provider,
      providerSubscriptionId: doc.providerSubscriptionId,
      currentPeriodStart: doc.currentPeriodStart,
      currentPeriodEnd: doc.currentPeriodEnd,
      trialEligible: doc.trialEligible,
      trialEndsAt: doc.trialEndsAt,
      cancelAtPeriodEnd: doc.cancelAtPeriodEnd,
      cancelledAt: doc.cancelledAt,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    })
  }
}
