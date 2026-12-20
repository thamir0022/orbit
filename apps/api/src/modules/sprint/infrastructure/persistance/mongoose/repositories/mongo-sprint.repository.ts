import { SprintConflictException } from '../../../../domain/exceptions/sprint-conflict.exception'
import { TeamId } from '@/modules/team/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import { ITransactionOptions } from '@/shared/application'
import { InjectModel } from '@nestjs/mongoose'
import { ClientSession, Model } from 'mongoose'
import { OnApplicationBootstrap } from '@nestjs/common'
import { sprintUuid } from '../mappers/sprint-uuid'

import { Sprint } from '../../../../domain/entities/sprint.entity'
import {
  FindSprintByWorkspaceIdAndTeamIdAndIdProps,
  FindSprintByWorkspaceIdAndTeamIdAndStatusProps,
  SprintRepository,
} from '../../../../application/ports/sprint-repository.port'
import { SprintId } from '../../../../domain/value-objects/sprint-id.vo'
import { SprintMapper } from '../mappers/sprint.mapper'
import { SprintModel } from '../schemas/sprint.schema'

/**
 * MongoDB implementation of the Sprint repository port.
 *
 * Keeps Mongoose-specific persistence concerns inside the
 * infrastructure layer while exposing domain aggregates to
 * the application layer.
 */
export class MongoSprintRepository
  implements SprintRepository, OnApplicationBootstrap
{
  constructor(
    @InjectModel(SprintModel.name)
    private readonly sprintModel: Model<SprintModel>
  ) {}

  private get counters() {
    return this.sprintModel.db.collection<{
      _id: string
      lastIssuedNumber: number
    }>('team_sprint_counters')
  }

  async onApplicationBootstrap(): Promise<void> {
    const scopes = this.sprintModel
      .aggregate([
        { $match: { number: null } },
        { $group: { _id: { workspaceId: '$workspaceId', teamId: '$teamId' } } },
      ])
      .cursor<{ _id: { workspaceId: unknown; teamId: unknown } }>()
    for await (const { _id } of scopes) {
      const scope = {
        workspaceId: sprintUuid(_id.workspaceId),
        teamId: sprintUuid(_id.teamId),
      }
      const key = await this.ensureCounter(scope)
      await this.sprintModel.db.transaction((session) =>
        this.assignNumbers(scope, key, false, session)
      )
    }
  }

  async createNumbered(
    workspaceId: WorkspaceId,
    teamId: TeamId,
    build: (
      number: number,
      options: ITransactionOptions
    ) => Sprint | Promise<Sprint>
  ): Promise<Sprint> {
    const scope = { workspaceId: workspaceId.value, teamId: teamId.value }
    const key = await this.ensureCounter(scope)
    // The driver's transaction helper retries write conflicts, including a race
    // between a migrating API instance and one already accepting new sprints.
    return this.sprintModel.db.transaction(async (session) => {
      const number = await this.assignNumbers(scope, key, true, session)
      const sprint = await build(number, { session })
      await this.save(sprint, { session })
      return sprint
    })
  }

  private async ensureCounter(scope: { workspaceId: string; teamId: string }) {
    const key = `${scope.workspaceId}/${scope.teamId}`.toLowerCase()
    if (await this.counters.findOne({ _id: key }, { projection: { _id: 1 } }))
      return key
    const last = await this.sprintModel
      .findOne(scope)
      .sort({ number: -1 })
      .select('number')
      .lean()
    // Initialize outside the transaction so concurrent first allocations can
    // safely upsert the same unique key on every supported MongoDB version.
    await this.counters.updateOne(
      { _id: key },
      { $setOnInsert: { lastIssuedNumber: last?.number ?? 0 } },
      { upsert: true }
    )
    return key
  }

  private async assignNumbers(
    scope: { workspaceId: string; teamId: string },
    key: string,
    reserveNext: boolean,
    session: ClientSession
  ): Promise<number> {
    // Include deleted sprints. A stable ID resolves identical creation times.
    const legacy = await this.sprintModel
      .find({ ...scope, number: null })
      .sort({ createdAt: 1, id: 1 })
      .select('_id')
      .session(session)
      .lean()
    const count = legacy.length + Number(reserveNext)
    if (count === 0) return 0
    const before = await this.counters.findOneAndUpdate(
      { _id: key },
      { $inc: { lastIssuedNumber: count } },
      { session, returnDocument: 'before' }
    )
    if (!before) throw new Error('Sprint number counter is missing.')
    if (legacy.length) {
      // Bypass Mongoose's immutable field and timestamp handling only for
      // the initial backfill. Preserve optimistic concurrency timestamps.
      await this.sprintModel.collection.bulkWrite(
        legacy.map(({ _id }, index) => ({
          updateOne: {
            filter: { _id, number: null },
            update: { $set: { number: before.lastIssuedNumber + index + 1 } },
          },
        })),
        { session }
      )
    }
    return before.lastIssuedNumber + count
  }

  /**
   * Finds a sprint by its domain identifier.
   */
  async findById(
    id: SprintId,
    options?: ITransactionOptions
  ): Promise<Sprint | null> {
    const document = await this.sprintModel
      .findOne({ id: id.value, deletedAt: null })
      .session(options?.session ?? null)
      .lean()
      .exec()

    return document ? SprintMapper.toDomain(document) : null
  }

  /**
   * Returns all sprints belonging to a team.
   *
   * Results are ordered by the most recent sprint start date.
   */
  async findByWorkspaceIdAndTeamId(
    workspaceId: WorkspaceId,
    teamId: TeamId,
    options?: ITransactionOptions
  ): Promise<Sprint[]> {
    const documents = await this.sprintModel
      .find({
        deletedAt: null,
        workspaceId: workspaceId.value,
        teamId: teamId.value,
      })
      .sort({
        startDate: -1,
        createdAt: -1,
      })
      .session(options?.session ?? null)
      .lean()
      .exec()

    return documents.map((document) => SprintMapper.toDomain(document))
  }

  /**
   * Finds a sprint scoped to a workspace and team.
   *
   * The workspace/team filter provides an additional tenant boundary
   * instead of relying only on the sprint identifier.
   */
  async findByWorkspaceIdAndTeamIdAndId(
    props: FindSprintByWorkspaceIdAndTeamIdAndIdProps,
    options?: ITransactionOptions
  ): Promise<Sprint | null> {
    const document = await this.sprintModel
      .findOne({
        id: props.sprintId.value,
        deletedAt: null,
        workspaceId: props.workspaceId.value,
        teamId: props.teamId.value,
      })
      .session(options?.session ?? null)
      .lean()
      .exec()

    return document ? SprintMapper.toDomain(document) : null
  }

  /**
   * Finds a sprint by its workspace, team, and lifecycle status.
   *
   * Commonly used to resolve the active sprint or validate
   * sprint lifecycle constraints.
   */
  async findByWorkspaceIdAndTeamIdAndStatus(
    props: FindSprintByWorkspaceIdAndTeamIdAndStatusProps,
    options?: ITransactionOptions
  ): Promise<Sprint | null> {
    const document = await this.sprintModel
      .findOne({
        deletedAt: null,
        workspaceId: props.workspaceId.value,
        teamId: props.teamId.value,
        status: props.status,
      })
      .session(options?.session ?? null)
      .lean()
      .exec()

    return document ? SprintMapper.toDomain(document) : null
  }

  /**
   * Persists a sprint aggregate.
   *
   * Mongoose timestamps manage createdAt and updatedAt.
   * Domain state is mapped to persistence state through the mapper.
   */
  async save(sprint: Sprint, options?: ITransactionOptions) {
    const persistenceData = SprintMapper.toPersistence(sprint)

    // Creation is insert-only; updates use a conditional write below.
    await new this.sprintModel(persistenceData).save({
      session: options?.session,
    })
  }

  async update(sprint: Sprint, options?: ITransactionOptions): Promise<void> {
    try {
      const result = await this.sprintModel
        .updateOne(
          {
            id: sprint.id.value,
            deletedAt: null,
            workspaceId: sprint.workspaceId.value,
            teamId: sprint.teamId.value,
            updatedAt: sprint.updatedAt,
          },
          {
            $set: {
              ...SprintMapper.toPersistence(sprint),
              // Advance even when two writes happen within one millisecond.
              updatedAt: new Date(
                Math.max(Date.now(), sprint.updatedAt.getTime() + 1)
              ),
            },
          },
          { runValidators: true, timestamps: false, session: options?.session }
        )
        .exec()
      if (result.matchedCount !== 1) throw new SprintConflictException()
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new SprintConflictException(
          'The team already has an active sprint.'
        )
      }
      throw error
    }
  }

  /**
   * Permanently removes a sprint by its domain identifier.
   */
  async delete(id: SprintId, options?: ITransactionOptions): Promise<void> {
    await this.sprintModel
      .deleteOne({
        id: id.value,
      })
      .session(options?.session ?? null)
      .exec()
  }
}
