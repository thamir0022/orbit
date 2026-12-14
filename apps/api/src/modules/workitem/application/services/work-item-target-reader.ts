import { Inject, Injectable } from '@nestjs/common'
import {
  TEAM_REPOSITORY,
  type TeamRepository,
} from '@/modules/team/application/ports/team-repository.port'
import type { WorkspaceId } from '@/modules/workspace/domain'
import { WorkItemId } from '../../domain/value-objects/work-item-id.vo'
import {
  WORK_ITEM_REPOSITORY,
  type WorkItemRepository,
} from '../ports/work-item-repository.port'

export const WORK_ITEM_TARGET_READER = Symbol('WorkItemTargetReader')

/** Checks whether an active workspace member can reach a work-item target. */
export interface IWorkItemTargetReader {
  exists(workspaceId: WorkspaceId, id: string): Promise<boolean>
}

/** Resolves both the work item and its owning team inside the same workspace. */
@Injectable()
export class WorkItemTargetReader implements IWorkItemTargetReader {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly items: WorkItemRepository,
    @Inject(TEAM_REPOSITORY) private readonly teams: TeamRepository
  ) {}

  async exists(workspaceId: WorkspaceId, id: string): Promise<boolean> {
    const item = await this.items.findByWorkspaceIdAndId({
      workspaceId,
      workItemId: WorkItemId.create(id),
    })
    if (!item || item.isDeleted) return false
    const team = await this.teams.findByWorkspaceIdAndId(
      workspaceId,
      item.teamId
    )
    return team !== null
  }
}
