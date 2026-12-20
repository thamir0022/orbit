import { normalizeSprintContent } from '../../../../domain/value-objects/sprint-content'
import { sprintUuid } from '../mappers/sprint-uuid'
import { ITransactionOptions } from '@/shared/application'
import { WorkspaceId } from '@/modules/workspace/domain'
import { InjectModel } from '@nestjs/mongoose'
import { Model, PipelineStage } from 'mongoose'
import { UUID } from 'mongodb'
import { TeamMemberStatus } from '@/modules/team/domain/enums/team-member-status.enum'

import {
  FindSprintQueryProps,
  FindSprintsQueryProps,
  QuerySortOrder,
  SprintQueryFilterProps,
  SprintQuerySortField,
  SprintQueryRepository,
  SprintListQueryResult,
} from '../../../../application/ports/sprint-query-repository.port'
import { SprintListItemOutput } from '../../../../application/contracts/sprint-list-item.output'
import { SprintModel } from '../schemas/sprint.schema'
import { sprintCapacityStages } from './sprint-capacity.pipeline'
import { capacityPercent } from '../../../../application/services/sprint-analytics'
import type {
  SprintMetrics,
  SprintOutcome,
} from '../../../../domain/interfaces/sprint-snapshot.interface'

type SprintQueryRow = Omit<
  SprintListItemOutput,
  'capacityPercent' | 'goal' | 'description'
> & {
  goal: SprintModel['goal']
  description: SprintModel['description']
  capacityScope: SprintMetrics | null
  capacityHistory: Pick<SprintOutcome, 'scope' | 'completed'>[]
}

interface SprintListAggregationResult {
  items: SprintQueryRow[]
  metadata: Array<{
    total: number
  }>
}

/**
 * MongoDB read-side implementation for Sprint queries.
 *
 * Returns optimized application read models instead of
 * reconstituting Sprint domain aggregates.
 */
export class MongoSprintQueryRepository implements SprintQueryRepository {
  constructor(
    @InjectModel(SprintModel.name)
    private readonly sprintModel: Model<SprintModel>
  ) {}

  async findMany(
    props: FindSprintsQueryProps,
    options?: ITransactionOptions
  ): Promise<SprintListQueryResult> {
    const { workspaceId, filters, pagination, sort } = props

    const page = Math.max(1, pagination.page)
    const limit = Math.min(Math.max(1, pagination.limit), 100)
    const skip = (page - 1) * limit

    const pipeline: PipelineStage[] = [
      {
        $match: this.buildMatchStage(workspaceId, filters),
      },

      // Sort before the facet so MongoDB can use a matching index.
      { $sort: this.buildSortStage(sort) },
      {
        $lookup: {
          from: 'team_members',
          localField: 'teamId',
          foreignField: 'teamId',
          pipeline: [
            {
              $match: {
                workspaceId: new UUID(workspaceId.value),
                userId: new UUID(props.actorId.value),
                status: TeamMemberStatus.ACTIVE,
              },
            },
            { $project: { _id: 1 } },
            { $limit: 1 },
          ],
          as: 'membership',
        },
      },
      {
        $match: {
          $or: [
            { 'membership.0': { $exists: true } },
            {
              teamId: {
                $in: (props.recoveryTeamIds ?? []).map(
                  (id) => new UUID(id.value)
                ),
              },
            },
          ],
        },
      },
      {
        $facet: {
          items: [
            {
              $skip: skip,
            },

            {
              $limit: limit,
            },

            ...this.buildUserEnrichmentStages(),
            ...sprintCapacityStages(),

            this.buildProjection(),
          ],

          metadata: [
            {
              $count: 'total',
            },
          ],
        },
      },
    ]

    const [result] = await this.executeAggregation<SprintListAggregationResult>(
      pipeline,
      options
    )

    const total = result?.metadata[0]?.total ?? 0

    return {
      items: (result?.items ?? []).map((item) => this.normalizeIds(item)),
      total,
      page,
      limit,
      hasNextPage: skip + limit < total,
    }
  }

  async findOne(
    props: FindSprintQueryProps,
    options?: ITransactionOptions
  ): Promise<SprintListItemOutput | null> {
    const pipeline: PipelineStage[] = [
      {
        $match: {
          deletedAt: null,
          workspaceId: new UUID(props.workspaceId.value),
          teamId: new UUID(props.teamId.value),
          ...('sprintId' in props
            ? { id: new UUID(props.sprintId.value) }
            : { number: props.number }),
        },
      },

      ...this.buildUserEnrichmentStages(),
      ...sprintCapacityStages(),

      this.buildProjection(),

      {
        $limit: 1,
      },
    ]

    const [result] = await this.executeAggregation<SprintQueryRow>(
      pipeline,
      options
    )

    return result ? this.normalizeIds(result) : null
  }

  // Keep list and detail response fields consistent.
  private buildProjection(): PipelineStage.Project {
    return {
      $project: {
        _id: 0,

        id: 1,
        number: 1,
        teamId: 1,

        name: 1,
        goal: 1,
        description: 1,

        status: 1,

        startDate: 1,
        endDate: 1,

        committedPoints: { $ifNull: ['$commitment.points', null] },
        capacityScope: 1,
        capacityHistory: 1,
        completedPoints: { $ifNull: ['$outcome.completed.points', null] },

        startedAt: 1,
        completedAt: 1,

        cancelledAt: 1,

        createdAt: 1,
        updatedAt: 1,

        createdBy: {
          id: { $ifNull: ['$createdByUser.id', '$createdBy'] },
          displayName: {
            $ifNull: ['$createdByUser.displayName', 'Deleted user'],
          },
          avatarUrl: { $ifNull: ['$createdByUser.avatarUrl', null] },
        },

        cancelledBy: {
          $cond: [
            {
              $ne: [{ $ifNull: ['$cancelledBy', null] }, null],
            },
            {
              id: { $ifNull: ['$cancelledByUser.id', '$cancelledBy'] },
              displayName: {
                $ifNull: ['$cancelledByUser.displayName', 'Deleted user'],
              },
              avatarUrl: {
                $ifNull: ['$cancelledByUser.avatarUrl', null],
              },
            },
            null,
          ],
        },
      },
    }
  }

  // Aggregations bypass Mongoose UUID getters.
  private normalizeIds({
    capacityScope,
    capacityHistory,
    ...item
  }: SprintQueryRow): SprintListItemOutput {
    return {
      ...item,
      goal: normalizeSprintContent(item.goal, 500, 'Sprint goal'),
      description: normalizeSprintContent(
        item.description,
        5000,
        'Sprint description'
      ),
      capacityPercent: capacityPercent(capacityScope, capacityHistory),
      id: sprintUuid(item.id),
      teamId: sprintUuid(item.teamId),
      createdBy: { ...item.createdBy, id: sprintUuid(item.createdBy.id) },
      cancelledBy: item.cancelledBy
        ? { ...item.cancelledBy, id: sprintUuid(item.cancelledBy.id) }
        : null,
    }
  }

  /**
   * Builds the tenant-scoped filter used by the read model.
   */
  private buildMatchStage(
    workspaceId: WorkspaceId,
    filters?: SprintQueryFilterProps
  ): Record<string, unknown> {
    const match: Record<string, unknown> = {
      deletedAt: null,
      workspaceId: new UUID(workspaceId.value),
    }

    if (!filters) {
      return match
    }

    /**
     * Team filter.
     */
    if (filters.teamId) {
      match.teamId = new UUID(filters.teamId.value)
    }

    /**
     * Single status filter.
     */
    if (filters.status) {
      match.status = filters.status
    }

    /**
     * Multiple status filter.
     *
     * Single `status` takes precedence over `statuses`.
     */
    if (!filters.status && filters.statuses?.length) {
      match.status = {
        $in: filters.statuses,
      }
    }

    /**
     * Search across sprint name, goal, and description.
     */
    const search = filters.search?.trim()

    if (search) {
      const escapedSearch = this.escapeRegex(search)

      match.$or = [
        'name',
        'goalText',
        'descriptionText',
        'goal',
        'description',
      ].map((field) => ({
        [field]: { $regex: escapedSearch, $options: 'i' },
      }))
    }

    /**
     * Sprint start-date range.
     */
    const startDate = this.buildDateRange(
      filters.startDateFrom,
      filters.startDateTo
    )

    if (startDate) {
      match.startDate = startDate
    }

    /**
     * Sprint end-date range.
     */
    const endDate = this.buildDateRange(filters.endDateFrom, filters.endDateTo)

    if (endDate) {
      match.endDate = endDate
    }

    return match
  }

  /**
   * Creates a whitelisted MongoDB sort definition.
   */
  private buildSortStage(sort?: {
    field: SprintQuerySortField
    order: QuerySortOrder
  }): Record<string, 1 | -1> {
    const field = sort?.field ?? 'startDate'
    const direction: 1 | -1 = sort?.order === 'asc' ? 1 : -1

    return {
      [field]: direction,

      /**
       * Stable secondary sort.
       *
       * Prevents inconsistent pagination when multiple sprints
       * share the same primary sort value.
       */
      id: 1,
    }
  }

  /**
   * Builds an optional date range.
   */
  private buildDateRange(
    from?: Date,
    to?: Date
  ): Record<string, Date> | undefined {
    if (!from && !to) {
      return undefined
    }

    const range: Record<string, Date> = {}

    if (from) {
      range.$gte = from
    }

    if (to) {
      range.$lte = to
    }

    return range
  }

  /**
   * Adds only the fields required by UserSummaryOutput.
   */
  private buildUserEnrichmentStages(): PipelineStage.FacetPipelineStage[] {
    return [
      {
        $lookup: {
          from: 'users',
          let: {
            createdById: '$createdBy',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ['$id', '$$createdById'],
                },
              },
            },
            {
              $project: {
                _id: 0,
                id: 1,
                displayName: 1,
                avatarUrl: 1,
              },
            },
          ],
          as: 'createdByUser',
        },
      },

      {
        $unwind: {
          path: '$createdByUser',
          preserveNullAndEmptyArrays: true,
        },
      },

      {
        $lookup: {
          from: 'users',
          let: {
            cancelledById: '$cancelledBy',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ['$id', '$$cancelledById'],
                },
              },
            },
            {
              $project: {
                _id: 0,
                id: 1,
                displayName: 1,
                avatarUrl: 1,
              },
            },
          ],
          as: 'cancelledByUser',
        },
      },

      {
        $unwind: {
          path: '$cancelledByUser',
          preserveNullAndEmptyArrays: true,
        },
      },
    ]
  }

  /**
   * Executes the aggregation with optional transaction support.
   */
  private async executeAggregation<T>(
    pipeline: PipelineStage[],
    options?: ITransactionOptions
  ): Promise<T[]> {
    const aggregation = this.sprintModel.aggregate<T>(pipeline)

    if (options?.session) {
      aggregation.session(options.session)
    }

    return aggregation.exec()
  }

  /**
   * Prevents user input from becoming an unintended regular expression.
   */
  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
}
