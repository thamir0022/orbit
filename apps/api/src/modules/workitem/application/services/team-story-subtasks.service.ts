import { Inject, Injectable } from '@nestjs/common'
import {
  type ITransactionManager,
  type ITransactionOptions,
  TRANSACTION_MANAGER,
} from '@/shared/application/ports/transaction-manager.interface'
import { WorkItem } from '../../domain/entities/work-item.entity'
import { WorkItemStatus } from '../../domain/enums/work-item-status.enum'
import { WorkItemType } from '../../domain/enums/work-item-type.enum'
import { WorkItemNotFoundException } from '../../domain/exceptions'
import { WorkItemKey } from '../../domain/value-objects/work-item-key.vo'
import type { WorkItemListItemOutput } from '../contracts/work-item-list-item.output'
import {
  WORK_ITEM_QUERY_REPOSITORY,
  type WorkItemListQueryResult,
  type WorkItemPaginationProps,
  type WorkItemQueryRepository,
} from '../ports/work-item-query-repository.port'
import {
  WORK_ITEM_REPOSITORY,
  type WorkItemRepository,
} from '../ports/work-item-repository.port'
import {
  CREATE_WORK_ITEM_USE_CASE,
  type ICreateWorkItemUseCase,
} from '../usecases/create-work-item'
import {
  TEAM_STORY_CONTEXT_SERVICE,
  type ITeamStoryContextService,
  type TeamStoryContextInput,
} from './team-story-context.service'

interface StoryInput extends TeamStoryContextInput {
  readonly storyKey: string
}

type UpdateSubtaskInput = StoryInput & {
  readonly taskKey: string
  readonly status: WorkItemStatus.DONE | WorkItemStatus.TODO
}

export interface StoryDetailOutput {
  readonly workItem: WorkItemListItemOutput & {
    readonly projectId: string | null
    readonly acceptanceCriteria: readonly string[]
  }
}

type WorkItemOutput = { readonly workItem: WorkItemListItemOutput }

export interface ITeamStorySubtasksService {
  detail(input: StoryInput): Promise<StoryDetailOutput>
  list(
    input: StoryInput & WorkItemPaginationProps
  ): Promise<WorkItemListQueryResult>
  create(
    input: StoryInput & { readonly title: string }
  ): Promise<WorkItemOutput>
  update(input: UpdateSubtaskInput): Promise<WorkItemOutput>
}

export const TEAM_STORY_SUBTASKS_SERVICE = Symbol('TeamStorySubtasksService')

@Injectable()
export class TeamStorySubtasksService implements ITeamStorySubtasksService {
  constructor(
    @Inject(TEAM_STORY_CONTEXT_SERVICE)
    private readonly context: ITeamStoryContextService,
    @Inject(WORK_ITEM_REPOSITORY) private readonly items: WorkItemRepository,
    @Inject(WORK_ITEM_QUERY_REPOSITORY)
    private readonly query: WorkItemQueryRepository,
    @Inject(CREATE_WORK_ITEM_USE_CASE)
    private readonly createWorkItem: ICreateWorkItemUseCase,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager
  ) {}

  async detail(input: StoryInput): Promise<StoryDetailOutput> {
    const story = await this.resolveStory(input)
    const row = await this.readRow(story)
    if (row.type !== WorkItemType.STORY) throw new WorkItemNotFoundException()
    return {
      workItem: {
        ...row,
        projectId: story.projectId?.value ?? null,
        acceptanceCriteria: story.acceptanceCriteria,
      },
    }
  }

  async list(
    input: StoryInput & WorkItemPaginationProps
  ): Promise<WorkItemListQueryResult> {
    const story = await this.resolveStory(input)
    return this.query.findMany({
      workspaceId: story.workspaceId,
      filters: {
        teamId: story.teamId,
        parentId: story.id,
        projectId: story.projectId,
        type: WorkItemType.TASK,
      },
      pagination: { page: input.page, limit: input.limit },
      sort: { field: 'number', order: 'desc' },
    })
  }

  async create(
    input: StoryInput & { readonly title: string }
  ): Promise<WorkItemOutput> {
    const story = await this.resolveStory(input)
    return this.createWorkItem.execute({
      workspaceId: story.workspaceId.value,
      teamId: story.teamId.value,
      projectId: story.projectId?.value,
      parentId: story.id.value,
      type: WorkItemType.TASK,
      actorId: input.actorId,
      title: input.title,
    })
  }

  async update(input: UpdateSubtaskInput): Promise<WorkItemOutput> {
    const story = await this.resolveStory(input)
    const key = WorkItemKey.create(input.taskKey).value
    return this.transactions.executeTransaction(
      async (session) => {
        const options = { session }
        const parent = await this.items.lockStory(
          {
            workspaceId: story.workspaceId,
            teamId: story.teamId,
            workItemId: story.id,
          },
          options
        )
        if (!parent) throw new WorkItemNotFoundException()
        const task = await this.items.findByWorkspaceIdAndKey(
          { workspaceId: parent.workspaceId, key },
          options
        )
        if (
          !task ||
          task.isDeleted ||
          task.type !== WorkItemType.TASK ||
          !task.teamId.equals(parent.teamId) ||
          !task.parentId?.equals(parent.id) ||
          task.projectId?.value !== parent.projectId?.value
        ) {
          throw new WorkItemNotFoundException()
        }
        if (task.status !== input.status) {
          task.setSubtaskCompletion(input.status === WorkItemStatus.DONE)
          await this.items.save(task, options)
        }
        return { workItem: await this.readRow(task, options) }
      },
      { retryTransient: true }
    )
  }

  private async resolveStory(input: StoryInput): Promise<WorkItem> {
    const context = await this.context.resolve(input)
    return this.context.findStory(context, input.storyKey)
  }

  private async readRow(
    item: WorkItem,
    options?: ITransactionOptions
  ): Promise<WorkItemListItemOutput> {
    const row = await this.query.findByWorkspaceIdAndTeamIdAndId(
      {
        workspaceId: item.workspaceId,
        teamId: item.teamId,
        workItemId: item.id,
      },
      options
    )
    if (!row) throw new WorkItemNotFoundException()
    return row
  }
}
