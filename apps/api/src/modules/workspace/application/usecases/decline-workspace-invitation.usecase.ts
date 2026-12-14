import { Inject, Injectable } from '@nestjs/common'
import {
  TRANSACTION_MANAGER,
  type ITransactionManager,
} from '@/shared/application'
import { WorkspaceInvitationNotFoundException } from '../../domain/exceptions/workspace.exception'
import {
  WORKSPACE_INVITATION_REPOSITORY,
  type IWorkspaceInvitationRepository,
} from '../repository/workspace-invitation.repository.interface'
import {
  WORKSPACE_INVITATION_SERVICE,
  type IWorkspaceInvitationService,
} from '../services/workspace-invitation.service.interface'
import { WorkspaceMemberCapacityService } from '../services/workspace-member-capacity.service'
import type { IDeclineWorkspaceInvitationUseCase } from './decline-workspace-invitation.interface'

@Injectable()
export class DeclineWorkspaceInvitationUseCase implements IDeclineWorkspaceInvitationUseCase {
  constructor(
    @Inject(WORKSPACE_INVITATION_SERVICE)
    private readonly invitationService: IWorkspaceInvitationService,
    @Inject(WORKSPACE_INVITATION_REPOSITORY)
    private readonly invitations: IWorkspaceInvitationRepository,
    private readonly capacity: WorkspaceMemberCapacityService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager
  ) {}

  async execute({ token }: { token: string }): Promise<void> {
    const tokenHash = this.invitationService.hashToken(token)
    await this.transactions.executeTransaction(
      async (session) => {
        const options = { session }
        const invitation = await this.invitations.findByTokenHash(
          tokenHash,
          options
        )
        if (!invitation) throw new WorkspaceInvitationNotFoundException()
        invitation.reject()
        await this.invitations.save(invitation, options)
        await this.capacity.release(invitation.workspaceId, options)
      },
      { retryTransient: true }
    )
  }
}
