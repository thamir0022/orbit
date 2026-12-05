import { Team } from '../../domain/entities/team.entity'
import { TeamDto } from '../contracts/team.dto'
import { TeamDocument } from '../../infrastructure/persistance/schemas/team.schema'
import { TeamId } from '../../domain/value-objects/team-id.vo'
import { WorkspaceId } from '@/modules/workspace/domain'
import { UserId } from '@/modules/user/domain'
import { TeamKey } from '../../domain/value-objects/team-key.vo'

export class TeamMapper {
  static toDomainDto(document: TeamDocument): Team {
    return Team.reconstitute({
      id: TeamId.fromString(String(document.id)),
      workspaceId: WorkspaceId.fromString(String(document.workspaceId)),
      name: document.name,
      key: TeamKey.create(document.key),
      description: document.description,
      avatarUrl: document.avatarUrl,
      leadId: document.leadId
        ? UserId.fromString(String(document.leadId))
        : null,
      status: document.status,
      createdBy: UserId.fromString(String(document.createdBy)),
      deletedAt: document.deletedAt ?? null,
      deletedBy: document.deletedBy
        ? UserId.fromString(String(document.deletedBy))
        : null,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    })
  }

  static toOutputDto(team: Team): TeamDto {
    return {
      id: team.id.value,
      name: team.name,
      description: team.description,
      avatarUrl: team.avatarUrl,
      leadId: team.leadId?.value,
      status: team.status,
      createdBy: team.createdBy.value,
      createdAt: team.createdAt,
      updatedAt: team.updatedAt,
    }
  }

  static toPersistance(team: Team): Partial<TeamDocument> {
    return {
      id: team.id.value,
      workspaceId: team.workspaceId.value,
      name: team.name,
      key: team.key.value,
      description: team.description,
      avatarUrl: team.avatarUrl,
      leadId: team.leadId?.value,
      status: team.status,
      createdBy: team.createdBy.value,
      deletedAt: team.deletedAt,
      deletedBy: team.deletedBy ? team.deletedBy.value : null,
      createdAt: team.createdAt,
      updatedAt: team.updatedAt,
    }
  }
}
