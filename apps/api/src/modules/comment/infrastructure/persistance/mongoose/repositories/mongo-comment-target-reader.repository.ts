import { Inject, Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'

import { WorkspaceId } from '@/modules/workspace/domain'
import { ProjectModel } from '@/modules/project/infrastructure/persistance/mongoose/schemas/project.schema'
import {
  WORK_ITEM_TARGET_READER,
  type IWorkItemTargetReader,
} from '@/modules/workitem/application/services/work-item-target-reader'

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

    @Inject(WORK_ITEM_TARGET_READER)
    private readonly workItems: IWorkItemTargetReader
  ) {}

  /** Checks that the resource is still available for discussion. */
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

      case CommentTargetType.WORK_ITEM:
        return this.workItems.exists(workspaceId, target.id)

      default:
        return false
    }
  }
}
