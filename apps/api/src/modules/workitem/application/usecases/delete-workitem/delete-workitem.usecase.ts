import { Inject, Injectable } from '@nestjs/common'

import { WorkspaceId } from '@/modules/workspace/domain'

import {
  WORK_ITEM_REPOSITORY,
  WorkItemRepository,
} from '../../ports/work-item-repository.port'
import { WorkItemKey } from '../../../domain/value-objects/work-item-key.vo'
import {
  WorkItemNotFoundException,
  WorkItemDeletionNotAllowedException,
} from '../../../domain/exceptions'
import { WorkItemType } from '../../../domain/enums/work-item-type.enum'
import {
  TRANSACTION_MANAGER,
  type ITransactionManager,
} from '@/shared/application'
import {
  TEAM_STORY_CONTEXT_SERVICE,
  type ITeamStoryContextService,
} from '../../services/team-story-context.service'

import { DeleteWorkItemInput } from './delete-workitem.input'
import { IDeleteWorkItemUseCase } from './delete-workitem.interface'
import { UserId } from '@/modules/user/domain'

/**
 * Soft deletes a work item through its domain aggregate.
 *
 * The use case resolves the aggregate, delegates deletion to the domain,
 * and persists the resulting state.
 */
@Injectable()
export class DeleteWorkItemUseCase implements IDeleteWorkItemUseCase {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY)
    private readonly workItemRepository: WorkItemRepository,
    @Inject(TEAM_STORY_CONTEXT_SERVICE)
    private readonly contextService: ITeamStoryContextService,
    @Inject(TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager
  ) {}

  async execute(input: DeleteWorkItemInput): Promise<void> {
    const workspaceId = WorkspaceId.create(input.workspaceId)

    const key = WorkItemKey.create(input.key)

    await this.transactions.executeTransaction(
      async (session) => {
        const workItem = await this.workItemRepository.findByWorkspaceIdAndKey(
          { workspaceId, key: key.value },
          { session }
        )
        if (
          !workItem ||
          (input.storyTeamId &&
            (workItem.teamId.value !== input.storyTeamId ||
              workItem.type !== WorkItemType.STORY))
        ) {
          throw new WorkItemNotFoundException()
        }
        if (
          workItem.type === WorkItemType.STORY ||
          (workItem.type === WorkItemType.TASK && workItem.parentId)
        ) {
          await this.contextService.requireActiveMember(
            workspaceId,
            input.actorId,
            { session }
          )
        }
        if (
          workItem.type === WorkItemType.STORY &&
          (await this.workItemRepository.hasLiveTaskChildren(
            { workspaceId, parentId: workItem.id },
            { session }
          ))
        ) {
          throw new WorkItemDeletionNotAllowedException(
            'Remove all subtasks before deleting this story.'
          )
        }
        workItem.delete(UserId.create(input.actorId))
        await this.workItemRepository.save(workItem, { session })
      },
      { retryTransient: true }
    )
  }
}
