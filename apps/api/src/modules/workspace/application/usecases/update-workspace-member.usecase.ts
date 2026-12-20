import {
  APPLICATION_EVENT_PUBLISHER,
  type ApplicationEventPublisher,
} from '@/shared/application/events/application-event-publisher.port'
import { publishAccessWithdrawal } from '@/shared/application/events/access-withdrawn'
import { Inject, Injectable, Logger } from '@nestjs/common'
import { UpdateWorkspaceMemberInput } from '../dtos'
import { UpdateWorkspaceMemberOutput } from '../dtos/outputs/update-workspace-member.output.dto'
import { IUpdateWorkspaceMemberUseCase } from './update-workspace-member.interface'
import { WorkspaceId, WorkspaceMemberStatus } from '../../domain'
import { UserId } from '@/modules/user/domain'
import {
  type IWorkspaceMemberRepository,
  WORKSPACE_MEMBER_REPOSITORY,
} from '../repository/workspace-member.repository.interface'
import { WorkspaceMemberNotFoundException } from '../../domain/exceptions/workspace.exception'
import {
  TRANSACTION_MANAGER,
  type ITransactionManager,
} from '@/shared/application'
import { WorkspaceMemberAccessService } from '../services/workspace-member-access.service'
import { WorkspaceMemberCapacityService } from '../services/workspace-member-capacity.service'
import {
  ROLE_REPOSITORY,
  type IRoleRepository,
} from '@/modules/authorization/application/repositories/role.repository'
import { assertAssignableMemberRole } from '../services/workspace-member-role'

@Injectable()
export class UpdateWorkspaceMemberUsecase implements IUpdateWorkspaceMemberUseCase {
  private readonly logger = new Logger(UpdateWorkspaceMemberUsecase.name)

  constructor(
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly workspaceMemberRepository: IWorkspaceMemberRepository,
    private readonly access: WorkspaceMemberAccessService,
    private readonly capacity: WorkspaceMemberCapacityService,
    @Inject(ROLE_REPOSITORY) private readonly roles: IRoleRepository,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager,
    @Inject(APPLICATION_EVENT_PUBLISHER)
    private readonly events: ApplicationEventPublisher
  ) {}

  async execute(
    input: UpdateWorkspaceMemberInput
  ): Promise<UpdateWorkspaceMemberOutput> {
    const workspaceId = WorkspaceId.fromString(input.workspaceId)

    const memberId = UserId.fromString(input.memberId)

    const result = await this.transactions.executeTransaction(
      async (session) => {
        const options = { session }
        const [member] =
          await this.workspaceMemberRepository.findMembersByWorkspaceIdAndUserIds(
            { workspaceId, userIds: [memberId] },
            options
          )
        if (!member) throw new WorkspaceMemberNotFoundException()
        this.logger.debug(member)
        const statusChanged =
          input.status !== undefined && input.status !== member.status
        const roleChanged =
          input.roleId !== undefined && input.roleId !== member.roleId.value
        const required: ('member:invite' | 'member:delete' | 'role:update')[] =
          []
        if (statusChanged)
          required.push(
            input.status === WorkspaceMemberStatus.ACTIVE
              ? 'member:invite'
              : 'member:delete'
          )
        if (roleChanged) required.push('role:update')
        const workspace = await this.access.authorize(
          workspaceId,
          input.actorId,
          required,
          options
        )

        if (input.roleId && roleChanged) {
          const role = await this.roles.findById(input.roleId, options)
          assertAssignableMemberRole(role, workspaceId)
          member.changeRole(input.roleId)
        }
        if (input.status && statusChanged) {
          if (!workspace.ownerId.equals(memberId)) {
            if (input.status === WorkspaceMemberStatus.ACTIVE) {
              await this.capacity.consume(workspaceId, options)
            } else {
              await this.capacity.release(workspaceId, options)
            }
          }
          member.changeStatus(input.status)
        }
        if (statusChanged || roleChanged)
          await this.workspaceMemberRepository.save(member, options)
        const updated = await this.workspaceMemberRepository.findMember(
          { workspaceId, memberId },
          options
        )
        if (!updated) throw new WorkspaceMemberNotFoundException()
        return { member: updated }
      },
      { retryTransient: true }
    )
    if (input.status === WorkspaceMemberStatus.SUSPENDED) {
      await publishAccessWithdrawal(this.events, {
        workspaceId: workspaceId.value,
        userId: memberId.value,
      })
    }
    return result
  }
}
