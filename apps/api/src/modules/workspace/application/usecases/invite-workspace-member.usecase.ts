import {
  AccountNotFoundException,
  Email,
  InvalidEmailException,
  UserId,
} from '@/modules/user/domain'
import {
  InviteWorkspaceMemberInput,
  InviteWorkspaceMemberOutput,
} from '../dtos'
import { IInviteWorkspaceMemberUseCase } from './invite-workspace-member.interface'
import { WorkspaceId } from '../../domain'
import { RoleId } from '@/modules/authorization/domain/value-objects/role-id.vo'
import {
  WORKSPACE_MEMBER_REPOSITORY,
  type IWorkspaceMemberRepository,
} from '../repository/workspace-member.repository.interface'
import { WorkspaceMemberAccessService } from '../services/workspace-member-access.service'
import { WorkspaceMemberCapacityService } from '../services/workspace-member-capacity.service'
import { Inject } from '@nestjs/common'
import {
  UserAlreadyWorkspaceMemberException,
  WorkspaceInvitationAlreadyExistsException,
} from '../../domain/exceptions/workspace.exception'
import {
  type IRoleRepository,
  ROLE_REPOSITORY,
} from '@/modules/authorization/application/repositories/role.repository'
import { assertAssignableMemberRole } from '../services/workspace-member-role'
import {
  WORKSPACE_INVITATION_REPOSITORY,
  type IWorkspaceInvitationRepository,
} from '../repository/workspace-invitation.repository.interface'
import {
  type IUserRepository,
  USER_REPOSITORY,
} from '@/modules/user/application'
import { WorkspaceInvitation } from '../../domain/entities/workspace-invitation.entity'
import {
  type ITransactionManager,
  TRANSACTION_MANAGER,
} from '@/shared/application'
import {
  type IMailService,
  MAIL_SERVICE,
} from '@/modules/mail/domain/ports/mail-service.port'
import {
  type IWorkspaceInvitationService,
  WORKSPACE_INVITATION_SERVICE,
} from '../services/workspace-invitation.service.interface'

export class InviteWorkspaceMemberUseCase implements IInviteWorkspaceMemberUseCase {
  constructor(
    private readonly access: WorkspaceMemberAccessService,
    private readonly capacity: WorkspaceMemberCapacityService,
    @Inject(WORKSPACE_MEMBER_REPOSITORY)
    private readonly members: IWorkspaceMemberRepository,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(ROLE_REPOSITORY)
    private readonly roleRepository: IRoleRepository,
    @Inject(WORKSPACE_INVITATION_REPOSITORY)
    private readonly invitationRepository: IWorkspaceInvitationRepository,
    @Inject(WORKSPACE_INVITATION_SERVICE)
    private readonly invitationService: IWorkspaceInvitationService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactionmanager: ITransactionManager,
    @Inject(MAIL_SERVICE)
    private readonly mailService: IMailService
  ) {}

  async execute(
    input: InviteWorkspaceMemberInput
  ): Promise<InviteWorkspaceMemberOutput> {
    const emailResult = Email.create(input.email)

    if (emailResult.isFailure)
      throw new InvalidEmailException(emailResult.error)

    const workspaceId = WorkspaceId.fromString(input.workspaceId)
    const inviterId = UserId.fromString(input.invitedBy)
    const roleId = RoleId.fromString(input.roleId)

    const token = this.invitationService.generateToken()
    const tokenHash = this.invitationService.hashToken(token)
    const { invitation, workspace, role, inviter } =
      await this.transactionmanager.executeTransaction(
        async (session) => {
          const options = { session }
          const workspace = await this.access.authorize(
            workspaceId,
            inviterId.value,
            ['member:invite'],
            options
          )
          const role = await this.roleRepository.findById(roleId.value, options)
          assertAssignableMemberRole(role, workspaceId)
          const inviter = await this.userRepository.findById(inviterId, options)
          if (!inviter) throw new AccountNotFoundException()
          const existingUser = await this.userRepository.findByEmail(
            emailResult.value,
            options
          )
          if (
            existingUser &&
            (existingUser.userId.equals(workspace.ownerId) ||
              (await this.members.exists(
                { workspaceId, userId: existingUser.userId },
                options
              )))
          )
            throw new UserAlreadyWorkspaceMemberException()

          if (
            await this.invitationRepository.existsPendingInvitation(
              workspaceId,
              emailResult.value,
              options
            )
          )
            throw new WorkspaceInvitationAlreadyExistsException()
          await this.capacity.consume(workspaceId, options)
          const invitation = WorkspaceInvitation.create({
            workspaceId,
            email: emailResult.value,
            roleId,
            invitedBy: inviterId,
            tokenHash,
          })
          await this.invitationRepository.save(invitation, options)
          return { invitation, workspace, role, inviter }
        },
        { retryTransient: true }
      )

    await this.mailService.sendWorkspaceInvitationEmail(
      emailResult.value.value,
      {
        workspaceName: workspace.name,
        roleName: role.name.value,
        expiresInDays: 7,
        inviterName: inviter?.displayName,
        invitationUrl: this.invitationService.buildInvitationUrl(token),
      }
    )

    return {
      invitationId: invitation.id.value,
      email: invitation.email.value,
      expiresAt: invitation.expiresAt,
    }
  }
}
