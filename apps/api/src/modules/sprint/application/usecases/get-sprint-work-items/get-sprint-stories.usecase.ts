import { Inject, Injectable } from '@nestjs/common'
import { ITransactionManager } from '@/shared/application'
import { SPRINT_TRANSACTION_MANAGER } from '../../ports/sprint-transaction-manager.port'
import {
  ISprintContextService,
  SPRINT_CONTEXT_SERVICE,
} from '../../services/sprint-context.service'
import {
  SprintWorkItemRepository,
  SPRINT_WORK_ITEM_REPOSITORY,
  SprintStoriesPage,
} from '../../ports/sprint-work-item-repository.port'
import { GetSprintWorkItemsInput } from './get-sprint-work-items.input'

export const GET_SPRINT_STORIES = Symbol('GetSprintStories')
export interface IGetSprintStoriesUseCase {
  execute(input: GetSprintWorkItemsInput): Promise<SprintStoriesPage>
}

@Injectable()
export class GetSprintStoriesUseCase implements IGetSprintStoriesUseCase {
  constructor(
    @Inject(SPRINT_CONTEXT_SERVICE)
    private readonly context: ISprintContextService,
    @Inject(SPRINT_WORK_ITEM_REPOSITORY)
    private readonly assignments: SprintWorkItemRepository,
    @Inject(SPRINT_TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager
  ) {}

  execute(input: GetSprintWorkItemsInput) {
    return this.transactions.executeTransaction(async (session) => {
      const options = { session }
      const sprint = await this.context.resolve(input, 'read', options, true)
      return this.assignments.findStories(
        input,
        sprint.completedAt ?? sprint.cancelledAt,
        input.page,
        input.limit,
        options
      )
    })
  }
}
