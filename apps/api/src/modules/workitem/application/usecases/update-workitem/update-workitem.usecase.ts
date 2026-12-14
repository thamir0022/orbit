import { Inject, Injectable } from '@nestjs/common'

import { WorkspaceId } from '@/modules/workspace/domain'
import {
  TRANSACTION_MANAGER,
  type ITransactionManager,
} from '@/shared/application'
import {
  TEAM_STORY_CONTEXT_SERVICE,
  type ITeamStoryContextService,
} from '../../services/team-story-context.service'
import { WorkItemType } from '../../../domain/enums/work-item-type.enum'

import {
  WORK_ITEM_QUERY_REPOSITORY,
  WorkItemQueryRepository,
} from '../../ports/work-item-query-repository.port'
import {
  WORK_ITEM_REPOSITORY,
  WorkItemRepository,
} from '../../ports/work-item-repository.port'
import {
  WorkItemNotFoundException,
  WorkItemProjectMismatchException,
  WorkItemInvalidParentTypeException,
} from '../../../domain/exceptions'
import { WorkItemKey } from '../../../domain/value-objects/work-item-key.vo'

import { IUpdateWorkItemUseCase } from './update-workitem.interface'
import { UpdateWorkItemInput } from './update-workitem.input'
import { UpdateWorkItemOutput } from './update-workitem.output'

/**
 * Updates a work item through its domain aggregate.
 *
 * The use case resolves the aggregate, delegates business rules
 * to the domain, persists the change, and returns the updated read model.
 */
@Injectable()
export class UpdateWorkItemUseCase implements IUpdateWorkItemUseCase {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY)
    private readonly workItemRepository: WorkItemRepository,

    @Inject(WORK_ITEM_QUERY_REPOSITORY)
    private readonly workItemQueryRepository: WorkItemQueryRepository,
    @Inject(TEAM_STORY_CONTEXT_SERVICE)
    private readonly contextService: ITeamStoryContextService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager
  ) {}

  async execute(input: UpdateWorkItemInput): Promise<UpdateWorkItemOutput> {
    const {
      workspaceId: workspaceIdValue,
      actorId,
      key: keyValue,
      ...updateProps
    } = input

    const workspaceId = WorkspaceId.create(workspaceIdValue)

    const key = WorkItemKey.create(keyValue)

    await this.transactions.executeTransaction(
      async (session) => {
        const workItem = await this.workItemRepository.findByWorkspaceIdAndKey(
          { workspaceId, key: key.value },
          { session }
        )
        if (!workItem) throw new WorkItemNotFoundException()

        const wasSubtask =
          workItem.type === WorkItemType.TASK && workItem.parentId !== null
        const wasStory = workItem.type === WorkItemType.STORY
        workItem.updateWorkItem(updateProps)
        const isSubtask =
          workItem.type === WorkItemType.TASK && workItem.parentId !== null
        if (wasSubtask || isSubtask) {
          await this.contextService.requireActiveMember(workspaceId, actorId, {
            session,
          })
        }
        if (isSubtask && workItem.parentId) {
          const parent = await this.contextService.lockTaskParent(
            workspaceId,
            workItem.teamId,
            workItem.parentId.value,
            { session }
          )
          if (parent.projectId?.value !== workItem.projectId?.value)
            throw new WorkItemProjectMismatchException()
          if (input.assigneeId)
            await this.contextService.validateAssignee(
              workspaceId,
              input.assigneeId,
              { session }
            )
        }
        if (
          wasStory &&
          workItem.type !== WorkItemType.STORY &&
          (await this.workItemRepository.hasLiveTaskChildren(
            { workspaceId, parentId: workItem.id },
            { session }
          ))
        ) {
          throw new WorkItemInvalidParentTypeException()
        }
        await this.workItemRepository.save(workItem, { session })
      },
      { retryTransient: true }
    )

    const updatedWorkItem =
      await this.workItemQueryRepository.findByWorkspaceIdAndKey({
        workspaceId,
        key: key,
      })

    if (!updatedWorkItem) {
      throw new WorkItemNotFoundException()
    }

    return {
      workItem: updatedWorkItem,
    }
  }
}
