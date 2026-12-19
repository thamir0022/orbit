import {
  APPLICATION_EVENT_PUBLISHER,
  type ApplicationEventPublisher,
} from '@/shared/application/events/application-event-publisher.port'
import { publishAccessWithdrawal } from '@/shared/application/events/access-withdrawn'
import { Inject, Injectable } from '@nestjs/common'
import { RemoveWorkspaceMemberInput } from '../dtos'
import { IRemoveWorkspaceMemberUseCase } from './remove-workspace-member.interface'
import { UserId } from '@/modules/user/domain'
import {
  type IWorkspaceMemberRepository,
  WORKSPACE_MEMBER_REPOSITORY,
} from '../repository/workspace-member.repository.interface'
import { WorkspaceId, WorkspaceMemberStatus } from '../../domain'
import { WorkspaceMemberNotFoundException } from '../../domain/exceptions/workspace.exception'

import {
  TRANSACTION_MANAGER,
  type ITransactionManager,
} from '@/shared/application'
import { WorkspaceMemberAccessService } from '../services/workspace-member-access.service'
import { WorkspaceMemberCapacityService } from '../services/workspace-member-capacity.service'

@Injectable()
export class RemoveWorkspaceMemberUseCase implements IRemoveWorkspaceMemberUseCase {
  constructor(
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly workspaceMemberRepository: IWorkspaceMemberRepository,
    private readonly access: WorkspaceMemberAccessService,
    private readonly capacity: WorkspaceMemberCapacityService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager,
    @Inject(APPLICATION_EVENT_PUBLISHER)
    private readonly events: ApplicationEventPublisher
  ) {}

  async execute(input: RemoveWorkspaceMemberInput): Promise<void> {
    const workspaceId = WorkspaceId.fromString(input.workspaceId)
    const memberId = UserId.fromString(input.memberId)

    await this.transactions.executeTransaction(
      async (session) => {
        const options = { session }
        const workspace = await this.access.authorize(
          workspaceId,
          input.actorId,
          ['member:delete'],
          options
        )
        const [member] =
          await this.workspaceMemberRepository.findMembersByWorkspaceIdAndUserIds(
            { workspaceId, userIds: [memberId] },
            options
          )
        if (!member) throw new WorkspaceMemberNotFoundException()
        await this.workspaceMemberRepository.removeMember(
          { workspaceId, memberId },
          options
        )
        if (
          !workspace.ownerId.equals(memberId) &&
          member.status === WorkspaceMemberStatus.ACTIVE
        ) {
          await this.capacity.release(workspaceId, options)
        }
      },
      { retryTransient: true }
    )
    await publishAccessWithdrawal(this.events, {
      workspaceId: workspaceId.value,
      userId: memberId.value,
    })
  }
}
