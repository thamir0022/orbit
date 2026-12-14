import { InjectModel } from '@nestjs/mongoose'
import {
  FindWorkItemByProjectIdAndNumberProps,
  FindWorkItemByWorkspaceIdAndIdProps,
  FindWorkItemByWorkspaceIdAndKeyProps,
  FindWorkItemsByWorkspaceIdAndParentIdProps,
  WorkItemRepository,
} from '../../../../application/ports/work-item-repository.port'
import { WorkItemModel } from '../schemas/work-item.schema'
import { Model } from 'mongoose'
import { WorkItemMapper } from '../mappers/work-item.mapper'
import { WorkItemId } from '../../../../domain/value-objects/work-item-id.vo'
import { ITransactionOptions } from '@/shared/application'
import { WorkItem } from '../../../../domain/entities/work-item.entity'
import { WorkItemType } from '../../../../domain/enums/work-item-type.enum'
import { TeamId } from '@/modules/team/domain'

export class MongoWorkItemRepository implements WorkItemRepository {
  constructor(
    @InjectModel(WorkItemModel.name)
    private readonly workItemModel: Model<WorkItemModel>
  ) {}

  async lockStory(
    props: FindWorkItemByWorkspaceIdAndIdProps & { readonly teamId: TeamId },
    options: Required<ITransactionOptions>
  ): Promise<WorkItem | null> {
    const story = await this.workItemModel
      .findOneAndUpdate(
        {
          id: props.workItemId.value,
          workspaceId: props.workspaceId.value,
          teamId: props.teamId.value,
          type: WorkItemType.STORY,
          deletedAt: null,
        },
        { $inc: { subtaskRevision: 1 } },
        { session: options.session, timestamps: false, returnDocument: 'after' }
      )
      .exec()
    return story ? WorkItemMapper.toDomain(story) : null
  }

  async hasLiveTaskChildren(
    { workspaceId, parentId }: FindWorkItemsByWorkspaceIdAndParentIdProps,
    options: Required<ITransactionOptions>
  ): Promise<boolean> {
    const child = await this.workItemModel
      .exists({
        workspaceId: workspaceId.value,
        parentId: parentId.value,
        type: WorkItemType.TASK,
        deletedAt: null,
      })
      .session(options.session)
      .exec()
    return child !== null
  }

  async findById(
    id: WorkItemId,
    options?: ITransactionOptions
  ): Promise<WorkItem | null> {
    const query = this.workItemModel.findOne({
      id: id.value,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    const document = await query.exec()

    return document ? WorkItemMapper.toDomain(document) : null
  }

  async findByWorkspaceIdAndId(
    props: FindWorkItemByWorkspaceIdAndIdProps,
    options?: ITransactionOptions
  ): Promise<WorkItem | null> {
    const query = this.workItemModel.findOne({
      workspaceId: props.workspaceId.value,
      id: props.workItemId.value,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    const document = await query.exec()

    return document ? WorkItemMapper.toDomain(document) : null
  }

  async findByWorkspaceIdAndKey(
    props: FindWorkItemByWorkspaceIdAndKeyProps,
    options?: ITransactionOptions
  ): Promise<WorkItem | null> {
    const query = this.workItemModel.findOne({
      workspaceId: props.workspaceId.value,
      key: props.key,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    const document = await query.exec()

    return document ? WorkItemMapper.toDomain(document) : null
  }

  async findByProjectIdAndNumber(
    props: FindWorkItemByProjectIdAndNumberProps,
    options?: ITransactionOptions
  ): Promise<WorkItem | null> {
    const query = this.workItemModel.findOne({
      projectId: props.projectId.value,
      number: props.number,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    const document = await query.exec()

    return document ? WorkItemMapper.toDomain(document) : null
  }

  async findByWorkspaceIdAndParentId(
    props: FindWorkItemsByWorkspaceIdAndParentIdProps,
    options?: ITransactionOptions
  ): Promise<WorkItem[]> {
    const query = this.workItemModel
      .find({
        workspaceId: props.workspaceId.value,
        parentId: props.parentId.value,
        deletedAt: null,
      })
      .sort({ createdAt: 1 })

    if (options?.session) {
      query.session(options.session)
    }

    const documents = await query.exec()

    return documents.map((document) => WorkItemMapper.toDomain(document))
  }

  async existsByWorkspaceIdAndKey(
    props: FindWorkItemByWorkspaceIdAndKeyProps,
    options?: ITransactionOptions
  ): Promise<boolean> {
    const query = this.workItemModel.exists({
      workspaceId: props.workspaceId.value,
      key: props.key,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    return (await query.exec()) !== null
  }

  async existsByProjectIdAndNumber(
    props: FindWorkItemByProjectIdAndNumberProps,
    options?: ITransactionOptions
  ): Promise<boolean> {
    const query = this.workItemModel.exists({
      projectId: props.projectId.value,
      number: props.number,
      deletedAt: null,
    })

    if (options?.session) {
      query.session(options.session)
    }

    return (await query.exec()) !== null
  }

  async save(entity: WorkItem, options?: ITransactionOptions): Promise<void> {
    const persistenceModel = WorkItemMapper.toPersistence(entity)
    if (entity.description === undefined) delete persistenceModel.description

    const query = this.workItemModel.updateOne(
      {
        id: entity.id.value,
        workspaceId: entity.workspaceId.value,
        teamId: entity.teamId.value,
      },
      {
        $set: persistenceModel,
        ...(entity.description === undefined
          ? { $unset: { description: 1 } }
          : {}),
      },
      {
        upsert: true,
        runValidators: true,
      }
    )

    if (options?.session) {
      query.session(options.session)
    }

    await query.exec()
  }

  async delete(id: WorkItemId, options?: ITransactionOptions): Promise<void> {
    const now = new Date()

    const query = this.workItemModel.updateOne(
      {
        id: id.value,
        deletedAt: null,
      },
      {
        $set: {
          deletedAt: now,
          updatedAt: now,
        },
      }
    )

    if (options?.session) {
      query.session(options.session)
    }

    await query.exec()
  }
}
