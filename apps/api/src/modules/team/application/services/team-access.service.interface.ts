import { ITransactionOptions } from '@/shared/application'
import { Team } from '../../domain/entities/team.entity'
import { TeamId } from '../../domain'
import { WorkspaceId } from '@/modules/workspace/domain'

export interface ITeamAccessService {
  isActiveMember(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<boolean>
  canLead(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<boolean>
  assertMemberOrLead(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<void>
  recoveryTeamIds(
    workspaceId: WorkspaceId,
    actorId: string,
    teamId?: TeamId
  ): Promise<TeamId[]>
  assertMember(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<void>
  assertLead(
    team: Team,
    actorId: string,
    options?: ITransactionOptions
  ): Promise<void>
}
export const TEAM_ACCESS_SERVICE = Symbol('TeamAccessService')
