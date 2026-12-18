import { Inject, Injectable } from '@nestjs/common'
import { DomainException } from '@/shared/domain'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId, WorkspaceMemberStatus } from '@/modules/workspace/domain'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type IWorkspaceMemberRepository,
} from '@/modules/workspace/application'
import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from './subscription-entitlement.port'
import {
  SUBSCRIPTION_PLAN_REPOSITORY,
  type ISubscriptionPlanRepository,
} from './repositories/subscription-plan.repository'

export const GET_WORKSPACE_BILLING = Symbol('GetWorkspaceBilling')

/** Reads the effective plan and the available catalog for an active workspace member. */
@Injectable()
export class GetWorkspaceBilling {
  constructor(
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: Pick<IWorkspaceMemberRepository, 'findMember'>,
    @Inject(SUBSCRIPTION_ENTITLEMENTS)
    private readonly entitlements: Pick<
      ISubscriptionEntitlementService,
      'resolve'
    >,
    @Inject(SUBSCRIPTION_PLAN_REPOSITORY)
    private readonly plans: Pick<ISubscriptionPlanRepository, 'list'>
  ) {}

  async execute(workspaceId: string | undefined, actorId: string) {
    const member =
      workspaceId &&
      (await this.members.findMember({
        workspaceId: WorkspaceId.create(workspaceId),
        memberId: UserId.create(actorId),
      }))
    if (
      !workspaceId ||
      !member ||
      member.status !== WorkspaceMemberStatus.ACTIVE
    ) {
      throw new DomainException({
        code: 'WORKSPACE_ACCESS_DENIED',
        message: 'An active workspace membership is required.',
        statusCode: 403,
      })
    }
    const [{ plan }, catalog] = await Promise.all([
      this.entitlements.resolve(workspaceId),
      this.plans.list(),
    ])
    return {
      workspaceId,
      currentPlan: {
        id: plan.id,
        name: plan.terms.name,
        description: plan.terms.description,
      },
      availablePlans: catalog
        .filter((offer) => offer.available)
        .map((offer) => ({
          id: offer.id,
          name: offer.terms.name,
          description: offer.terms.description,
          currency: offer.currency,
          monthlyPrice: offer.monthlyPrice,
          annualPrice: offer.terms.pricing.annual,
          isUpgrade:
            offer.monthlyPrice > plan.monthlyPrice ||
            (offer.monthlyPrice === plan.monthlyPrice &&
              offer.terms.pricing.annual > plan.terms.pricing.annual),
        })),
    }
  }
}
