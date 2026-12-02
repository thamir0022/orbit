import {
  sprintContentText,
  sprintParagraphs,
} from '../../../../domain/value-objects/sprint-content'
import { sprintUuid } from './sprint-uuid'
import { TeamId } from '@/modules/team/domain'
import { UserId } from '@/modules/user/domain'
import { WorkspaceId } from '@/modules/workspace/domain'

import { Sprint } from '../../../../domain/entities/sprint.entity'
import { SprintId } from '../../../../domain/value-objects/sprint-id.vo'
import { SprintModel } from '../schemas/sprint.schema'

/**
 * Maps between the Sprint domain aggregate and its
 * MongoDB persistence representation.
 *
 * Query/read models are intentionally not mapped here.
 * They belong to the dedicated query repository.
 */
export class SprintMapper {
  /**
   * Reconstitutes a Sprint aggregate from a persistence document.
   */
  static toDomain(document: SprintModel): Sprint {
    return Sprint.reconstitute({
      id: SprintId.fromString(sprintUuid(document.id)),
      number: document.number,

      workspaceId: WorkspaceId.fromString(sprintUuid(document.workspaceId)),
      teamId: TeamId.fromString(sprintUuid(document.teamId)),

      name: document.name,
      goal:
        typeof document.goal === 'string'
          ? sprintParagraphs(document.goal)
          : document.goal,
      description:
        typeof document.description === 'string'
          ? sprintParagraphs(document.description)
          : document.description,

      startDate: document.startDate,
      endDate: document.endDate,

      status: document.status,
      deletedBy: document.deletedBy ?? null,
      deletedAt: document.deletedAt ?? null,
      cancellationReason: document.cancellationReason ?? null,
      completedBy: document.completedBy ?? null,
      startedBy: document.startedBy ?? null,
      outcome: document.outcome ?? null,
      commitment: document.commitment ?? null,

      createdBy: UserId.fromString(sprintUuid(document.createdBy)),
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,

      startedAt: document.startedAt ?? null,
      completedAt: document.completedAt ?? null,

      cancelledAt: document.cancelledAt ?? null,
      cancelledBy: document.cancelledBy
        ? UserId.fromString(sprintUuid(document.cancelledBy))
        : null,
    })
  }

  /**
   * Converts a Sprint aggregate into its persistence representation.
   *
   * createdAt and updatedAt are intentionally omitted because
   * the repository owns persistence timestamps.
   */
  static toPersistence(sprint: Sprint): Partial<SprintModel> {
    return {
      id: sprint.id.value,
      number: sprint.number,

      workspaceId: sprint.workspaceId.value,
      teamId: sprint.teamId.value,

      name: sprint.name,
      goal: sprint.goal,
      goalText: sprintContentText(sprint.goal),
      description: sprint.description,
      descriptionText: sprintContentText(sprint.description),

      startDate: sprint.startDate,
      endDate: sprint.endDate,

      status: sprint.status,
      deletedBy: sprint.deletedBy?.value,
      deletedAt: sprint.deletedAt,
      cancellationReason: sprint.cancellationReason,
      completedBy: sprint.completedBy?.value,
      startedBy: sprint.startedBy?.value,
      outcome: sprint.outcome,
      commitment: sprint.commitment,

      createdBy: sprint.createdBy.value,
      // The repository owns persistence timestamps.

      startedAt: sprint.startedAt,
      completedAt: sprint.completedAt,

      cancelledAt: sprint.cancelledAt,
      cancelledBy: sprint.cancelledBy?.value ?? null,
    }
  }
}
