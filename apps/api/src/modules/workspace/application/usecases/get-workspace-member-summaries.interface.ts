import { PaginationMeta } from '@/shared/application'
import { WorkspaceMemberSummary } from '../model/workspace-member-summary'
import type { WorkspaceMemberStatus } from '../../domain'

/** Pages directory identities for the authenticated workspace and requested status. */
export interface GetWorkspaceMemberSummariesInput {
  readonly workspaceId: string
  readonly page: number
  readonly limit: number
  readonly status?: WorkspaceMemberStatus
}

export interface GetWorkspaceMemberSummariesOutput {
  readonly workspaceMembers: WorkspaceMemberSummary[]
  readonly meta: PaginationMeta
}

/** Lists workspace members without exposing account or role details. */
export interface IGetWorkspaceMemberSummariesUseCase {
  execute(
    input: GetWorkspaceMemberSummariesInput
  ): Promise<GetWorkspaceMemberSummariesOutput>
}

export const GET_WORKSPACE_MEMBER_SUMMARIES = Symbol(
  'GET_WORKSPACE_MEMBER_SUMMARIES'
)
