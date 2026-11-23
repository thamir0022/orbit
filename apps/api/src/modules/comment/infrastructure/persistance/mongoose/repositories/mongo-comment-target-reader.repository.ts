import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'

import { WorkspaceId } from '@/modules/workspace/domain'
import { ProjectModel } from '@/modules/project/infrastructure/persistance/mongoose/schemas/project.schema'
import { WorkItemModel } from '@/modules/workitem/infrastructure/persistance/mongoose/schemas/work-item.schema'

import type { ICommentTargetReader } from '../../../../application/ports/comment-target-reader.port'
import { CommentTargetType } from '../../../../domain/enums/comment-target-type.enum'
import { CommentTarget } from '../../../../domain/value-objects/comment-target.vo'

/**
 * Resolves supported comment targets using workspace-scoped MongoDB queries.
 * Deleted resources are not considered valid discussion targets.
 */
@Injectable()
export class MongoCommentTargetReader implements ICommentTargetReader {
  constructor(
    @InjectModel(ProjectModel.name)
    private readonly projectModel: Model<ProjectModel>,

    @InjectModel(WorkItemModel.name)
    private readonly workItemModel: Model<WorkItemModel>
  ) {}

  async exists(
    workspaceId: WorkspaceId,
    target: CommentTarget
  ): Promise<boolean> {
    const filter = {
      id: target.id,
      workspaceId: workspaceId.value,
      deletedAt: null,
    }

    switch (target.type) {
      case CommentTargetType.PROJECT: {
        const project = await this.projectModel.exists(filter)
        return project !== null
      }

      case CommentTargetType.WORK_ITEM: {
        const workItem = await this.workItemModel.exists(filter)
        return workItem !== null
      }

      default:
        return false
    }
  }
}
