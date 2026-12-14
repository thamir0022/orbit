export interface IDeclineWorkspaceInvitationUseCase {
  execute(input: { token: string }): Promise<void>
}

export const DECLINE_WORKSPACE_INVITATION = Symbol(
  'IDeclineWorkspaceInvitationUseCase'
)
