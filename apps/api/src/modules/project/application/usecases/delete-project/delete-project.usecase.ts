import { Inject, Injectable } from '@nestjs/common'

import { ProjectKey } from '../../../domain/value-objects/project-key.vo'
import { ProjectNotFoundException } from '../../../domain/exceptions'

import { UserId } from '@/modules/user/domain'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  IWorkspaceMemberRepository,
} from '@/modules/workspace/application'
import { ITransactionManager, TRANSACTION_MANAGER } from '@/shared/application'
import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from '@/modules/subscription/application/subscription-entitlement.port'
import { WorkspaceId, WorkspaceMemberStatus } from '@/modules/workspace/domain'
import {
  WorkspaceMemberNotFoundException,
  WorkspaceMemberNotActiveException,
} from '@/modules/workspace/domain/exceptions/workspace.exception'

import {
  PROJECT_REPOSITORY,
  ProjectRepository,
} from '../../ports/project-repository.port'

import { DeleteProjectInput } from './delete-project.input'
import { IDeleteProjectUseCase } from './delete-project.interface'

/**
 * Soft-deletes a project after validating its workspace ownership.
 */
@Injectable()
export class DeleteProjectUseCase implements IDeleteProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly workspaceMemberRepository: IWorkspaceMemberRepository,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager,
    @Inject(SUBSCRIPTION_ENTITLEMENTS)
    private readonly entitlements: ISubscriptionEntitlementService
  ) {}

  async execute(input: DeleteProjectInput): Promise<void> {
    const workspaceId = WorkspaceId.create(input.workspaceId)
    const projectkey = ProjectKey.create(input.projectKey)
    const actorId = UserId.create(input.actorId)

    await this.transactionManager.executeTransaction(
      async (session) => {
        const [actor] =
          await this.workspaceMemberRepository.findMembersByWorkspaceIdAndUserIds(
            { workspaceId, userIds: [actorId] },
            { session }
          )
        if (!actor) throw new WorkspaceMemberNotFoundException()
        if (actor.status !== WorkspaceMemberStatus.ACTIVE)
          throw new WorkspaceMemberNotActiveException()
        const project = await this.projectRepository.findByWorkspaceIdAndKey(
          { workspaceId, key: projectkey },
          { session }
        )

        if (!project) throw new ProjectNotFoundException()

        project.delete(actorId)

        await this.projectRepository.save(project, { session })
        await this.entitlements.release(workspaceId.value, 'projects', 1, {
          session,
        })
      },
      { retryTransient: true }
    )
  }
}
