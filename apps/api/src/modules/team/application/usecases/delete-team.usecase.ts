import {
  TEAM_ACCESS_SERVICE,
  ITeamAccessService,
} from '../services/team-access.service.interface'
import { Inject, Injectable } from '@nestjs/common'
import { IDeleteTeamUseCase } from './delete-team.interface'
import { DeleteTeamInput } from '../dtos'
import { WorkspaceId, WorkspaceStatus } from '@/modules/workspace/domain'
import { UserId } from '@/modules/user/domain'
import { ITransactionManager, TRANSACTION_MANAGER } from '@/shared/application'
import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from '@/modules/subscription/application/subscription-entitlement.port'
import {
  IWorkspaceRepository,
  WORKSPACE_REPOSITORY,
} from '@/modules/workspace/application'
import { TEAM_REPOSITORY, TeamRepository } from '../ports/team-repository.port'
import {
  WorkspaceNotActiveException,
  WorkspaceNotFoundException,
} from '@/modules/workspace/domain/exceptions/workspace.exception'
import { TeamNotFoundException } from '../../domain/exceptions'
import { TeamKey } from '../../domain/value-objects/team-key.vo'

/** Deletes a team after verifying current team leadership. */

@Injectable()
export class DeleteTeamUseCase implements IDeleteTeamUseCase {
  constructor(
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaceRepo: IWorkspaceRepository,
    @Inject(TEAM_REPOSITORY)
    private readonly teamRepo: TeamRepository,
    @Inject(TEAM_ACCESS_SERVICE) private readonly access: ITeamAccessService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager,
    @Inject(SUBSCRIPTION_ENTITLEMENTS)
    private readonly entitlements: ISubscriptionEntitlementService
  ) {}

  async execute(input: DeleteTeamInput): Promise<void> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const key = TeamKey.create(input.key)
    const userId = UserId.create(input.userId)

    const workspace = await this.workspaceRepo.findById(workspaceId)

    if (!workspace) throw new WorkspaceNotFoundException()

    if (workspace.status !== WorkspaceStatus.ACTIVE)
      throw new WorkspaceNotActiveException(workspace.status)

    await this.transactionManager.executeTransaction(
      async (session) => {
        const team = await this.teamRepo.findByWorkspaceIdAndKey(
          { workspaceId, key },
          { session }
        )

        if (!team) throw new TeamNotFoundException()

        // Protect team settings with current membership and leadership.
        await this.access.assertLead(team, input.userId, { session })

        team.delete(userId)

        await this.teamRepo.save(team, { session })
        await this.entitlements.release(workspaceId.value, 'teams', 1, {
          session,
        })
      },
      { retryTransient: true }
    )
  }
}
