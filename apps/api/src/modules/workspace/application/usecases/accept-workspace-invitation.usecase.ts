import { Inject, Injectable } from '@nestjs/common'
import {
  AcceptWorkspaceInvitationInput,
  AcceptWorkspaceInvitationOutput,
} from '../dtos'
import { IAcceptWorkspaceInvitationUseCase } from './accept-workspace-invitation.interface'
import {
  type IWorkspaceInvitationService,
  WORKSPACE_INVITATION_SERVICE,
} from '../services/workspace-invitation.service.interface'
import {
  type IUserRepository,
  USER_REPOSITORY,
} from '@/modules/user/application'
import {
  type ITransactionManager,
  TRANSACTION_MANAGER,
} from '@/shared/application'
import { AccountNotFoundException, UserId } from '@/modules/user/domain'
import { RedeemWorkspaceInvitationService } from '../services/redeem-workspace-invitation.service'

@Injectable()
export class AcceptWorkspaceInvitationUseCase implements IAcceptWorkspaceInvitationUseCase {
  constructor(
    @Inject(WORKSPACE_INVITATION_SERVICE)
    private readonly invitationService: IWorkspaceInvitationService,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    private readonly redemption: RedeemWorkspaceInvitationService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager
  ) {}

  async execute(
    input: AcceptWorkspaceInvitationInput
  ): Promise<AcceptWorkspaceInvitationOutput> {
    const tokenHash = this.invitationService.hashToken(input.token)
    return this.transactions.executeTransaction(
      async (session) => {
        const options = { session }
        const user = await this.users.findById(
          UserId.fromString(input.userId),
          options
        )
        if (!user) throw new AccountNotFoundException()
        const { workspace } = await this.redemption.redeem(
          tokenHash,
          user,
          options
        )
        return { workspaceSlug: workspace.slug }
      },
      { retryTransient: true }
    )
  }
}
