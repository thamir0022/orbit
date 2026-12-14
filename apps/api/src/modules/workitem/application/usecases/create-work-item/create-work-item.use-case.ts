import {
  SUBSCRIPTION_ENTITLEMENTS,
  type ISubscriptionEntitlementService,
} from '@/modules/subscription/application/subscription-entitlement.port'
import { Inject, Injectable } from '@nestjs/common'

import { TeamId } from '@/modules/team/domain'
import {
  TEAM_REPOSITORY,
  TeamRepository,
} from '@/modules/team/application/ports/team-repository.port'
import { WorkspaceId } from '@/modules/workspace/domain'

import { WorkItem } from '../../../domain/entities/work-item.entity'
import {
  WorkItemNotFoundException,
  WorkItemProjectMismatchException,
} from '../../../domain/exceptions'
import { WorkItemType } from '../../../domain/enums/work-item-type.enum'
import {
  TEAM_STORY_CONTEXT_SERVICE,
  type ITeamStoryContextService,
} from '../../services/team-story-context.service'
import { WorkItemKey } from '../../../domain/value-objects/work-item-key.vo'

import {
  WORK_ITEM_NUMBER_ALLOCATOR,
  WorkItemNumberAllocator,
} from '../../ports/work-item-number-allocator.port'
import {
  WORK_ITEM_QUERY_REPOSITORY,
  WorkItemQueryRepository,
} from '../../ports/work-item-query-repository.port'
import {
  WORK_ITEM_REPOSITORY,
  WorkItemRepository,
} from '../../ports/work-item-repository.port'

import {
  ITransactionManager,
  TRANSACTION_MANAGER,
} from '@/shared/application/ports/transaction-manager.interface'

import { CreateWorkItemInput } from './create-work-item.input'
import { ICreateWorkItemUseCase } from './create-work-item.interface'
import { CreateWorkItemOutput } from './create-work-item.output'
import { TeamNotFoundException } from '@/modules/team/domain/exceptions'

@Injectable()
export class CreateWorkItemUseCase implements ICreateWorkItemUseCase {
  constructor(
    @Inject(SUBSCRIPTION_ENTITLEMENTS)
    private readonly entitlements: ISubscriptionEntitlementService,
    @Inject(TEAM_REPOSITORY)
    private readonly teamRepository: TeamRepository,

    @Inject(WORK_ITEM_NUMBER_ALLOCATOR)
    private readonly workItemNumberAllocator: WorkItemNumberAllocator,

    @Inject(WORK_ITEM_REPOSITORY)
    private readonly workItemRepository: WorkItemRepository,

    @Inject(WORK_ITEM_QUERY_REPOSITORY)
    private readonly workItemQueryRepository: WorkItemQueryRepository,

    @Inject(TRANSACTION_MANAGER)
    private readonly transactionManager: ITransactionManager,
    @Inject(TEAM_STORY_CONTEXT_SERVICE)
    private readonly contextService: ITeamStoryContextService
  ) {}

  async execute(input: CreateWorkItemInput): Promise<CreateWorkItemOutput> {
    const {
      workspaceId: workspaceIdValue,
      teamId: teamIdValue,
      ...workItemProps
    } = input

    const workspaceId = WorkspaceId.create(workspaceIdValue)
    const teamId = TeamId.create(teamIdValue)

    const team = await this.teamRepository.findByWorkspaceIdAndId(
      workspaceId,
      teamId
    )

    if (!team) {
      throw new TeamNotFoundException()
    }

    const workItem = await this.transactionManager.executeTransaction(
      async (session) => {
        await this.entitlements.requireFeature(workspaceId.value, 'workItems', {
          session,
        })

        let projectId = input.projectId
        if (input.type === WorkItemType.TASK && input.parentId) {
          await this.contextService.requireActiveMember(
            workspaceId,
            input.actorId,
            { session }
          )
          const parent = await this.contextService.lockTaskParent(
            workspaceId,
            teamId,
            input.parentId,
            { session }
          )
          if (projectId != null && projectId !== parent.projectId?.value) {
            throw new WorkItemProjectMismatchException()
          }
          projectId = parent.projectId?.value
          if (input.assigneeId)
            await this.contextService.validateAssignee(
              workspaceId,
              input.assigneeId,
              { session }
            )
        }

        const sequence = await this.workItemNumberAllocator.allocateNextNumber(
          workspaceId,
          teamId,
          { session }
        )

        const key = WorkItemKey.fromSequence(team.key.value, sequence)

        const newWorkItem = WorkItem.create({
          ...workItemProps,
          projectId,
          workspaceId: workspaceId.value,
          teamId: teamId.value,
          key,
          number: sequence,
          createdBy: input.actorId,
        })

        await this.workItemRepository.save(newWorkItem, { session })

        return newWorkItem
      },
      { retryTransient: true }
    )

    const result =
      await this.workItemQueryRepository.findByWorkspaceIdAndTeamIdAndId({
        workspaceId: workItem.workspaceId,
        teamId: workItem.teamId,
        workItemId: workItem.id,
      })

    if (!result) {
      throw new WorkItemNotFoundException()
    }

    return {
      workItem: result,
    }
  }
}
