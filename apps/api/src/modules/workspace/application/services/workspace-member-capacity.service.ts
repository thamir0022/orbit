import { Inject, Injectable } from '@nestjs/common'
import type { ITransactionOptions } from '@/shared/application'
import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from '@/modules/subscription/application/subscription-entitlement.port'
import { WorkspaceId } from '../../domain'

@Injectable()
export class WorkspaceMemberCapacityService {
  constructor(
    @Inject(SUBSCRIPTION_ENTITLEMENTS)
    private readonly entitlements: ISubscriptionEntitlementService
  ) {}

  consume(workspaceId: WorkspaceId, options: Required<ITransactionOptions>) {
    return this.entitlements.consume(workspaceId.value, 'members', 1, options)
  }

  release(workspaceId: WorkspaceId, options: Required<ITransactionOptions>) {
    return this.entitlements.release(workspaceId.value, 'members', 1, options)
  }
}
