import { Inject, Injectable } from '@nestjs/common'
import { SPRINT_TRANSACTION_MANAGER } from '../../ports/sprint-transaction-manager.port'
import { ITransactionManager } from '@/shared/application'
import {
  SPRINT_CONTEXT_SERVICE,
  ISprintContextService,
  SprintActorScope,
} from '../../services/sprint-context.service'
import {
  SPRINT_SNAPSHOT_SERVICE,
  ISprintSnapshotService,
} from '../../services/sprint-snapshot.service'
import { IGetSprintSummaryUseCase } from './get-sprint-summary.interface'
import { SprintSummaryOutput } from './get-sprint-summary.output'
import {
  closedProgress,
  recordedProgress,
} from '../../services/sprint-analytics'

/** Returns frozen sprint measurements alongside current progress when applicable. */

@Injectable()
export class GetSprintSummaryUseCase implements IGetSprintSummaryUseCase {
  constructor(
    @Inject(SPRINT_CONTEXT_SERVICE)
    private readonly context: ISprintContextService,
    @Inject(SPRINT_SNAPSHOT_SERVICE)
    private readonly snapshots: ISprintSnapshotService,
    @Inject(SPRINT_TRANSACTION_MANAGER)
    private readonly transactions: ITransactionManager
  ) {}

  // A snapshot read prevents scope totals from mixing different revisions.
  async execute(input: SprintActorScope): Promise<SprintSummaryOutput> {
    return this.transactions.executeTransaction(async (session) => {
      const sprint = await this.context.resolve(
        input,
        'read',
        { session },
        true
      )
      const open = sprint.isPlanned || sprint.isActive
      const snapshot = open
        ? await this.snapshots.load(input, { session })
        : null
      const live = snapshot
        ? this.snapshots.outcome(snapshot, false, sprint.startedAt)
        : null
      const closedAt = sprint.completedAt ?? sprint.cancelledAt
      const outcome = sprint.outcome
      return {
        progress: snapshot
          ? recordedProgress(sprint, snapshot.episodes, new Date())
          : closedProgress(outcome, closedAt),
        sprintId: sprint.id.value,
        number: sprint.number,
        status: sprint.status,
        committedAt: sprint.startedAt,
        closedAt,
        commitment: sprint.commitment,
        outcome,
        live,
        cancelledBy: sprint.cancelledBy?.value ?? null,
        startedBy: sprint.startedBy?.value ?? null,
        completedBy: sprint.completedBy?.value ?? null,
        cancellationReason: sprint.cancellationReason,
      }
    })
  }
}
