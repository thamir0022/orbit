import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, type PipelineStage, type QueryFilter } from 'mongoose'
import { UserModel } from '@/modules/user/infrastructure/persistence/schema/user.schema'
import { WorkspaceModel } from '@/modules/workspace/infrastructure/persistence/schema/workspace.schema'
import type {
  DashboardReader,
  DirectoryEntry,
  ListUsersQuery,
  UserDirectoryEntry,
} from '../application/dashboard-reader'
import {
  bucketCounts,
  dashboardPeriods,
  type DateCount,
  type DashboardPeriod,
} from '../application/dashboard-metrics'

function earliestActivity(counts: DateCount[], now: Date) {
  let earliest = now.toISOString().slice(0, 10)
  for (const row of counts) {
    if (row._id < earliest) earliest = row._id
  }
  return new Date(earliest)
}

/** Reads platform reporting and directory data from MongoDB. */
@Injectable()
export class MongoDashboardReader implements DashboardReader {
  constructor(
    @InjectModel(UserModel.name) private readonly users: Model<UserModel>,
    @InjectModel(WorkspaceModel.name)
    private readonly workspaces: Model<WorkspaceModel>
  ) {}

  async metrics(period: DashboardPeriod) {
    const now = new Date()
    const window =
      period === 'all-time' ? undefined : dashboardPeriods(period, now)
    const step = window?.step ?? 'month'
    const pipeline: PipelineStage[] = [
      {
        $match: window
          ? {
              $or: [window.current, window.previous].map((range) => ({
                createdAt: { $gte: range.start, $lt: range.end },
              })),
            }
          : { createdAt: { $lt: now } },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: step === 'month' ? '%Y-%m-01' : '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
    ]
    const [userTotal, workspaceTotal, userCounts, workspaceCounts] =
      await Promise.all([
        this.users.countDocuments({ deletedAt: null }).exec(),
        this.workspaces.countDocuments({ deletedAt: null }).exec(),
        this.users.aggregate<DateCount>(pipeline).exec(),
        this.workspaces.aggregate<DateCount>(pipeline).exec(),
      ])
    const { current, previous } =
      window ??
      dashboardPeriods(
        'all-time',
        now,
        earliestActivity([...userCounts, ...workspaceCounts], now)
      )
    const metric = (total: number, counts: DateCount[]) => ({
      total,
      current: bucketCounts(current, counts, step),
      previous: bucketCounts(previous, counts, step),
    })
    return {
      current,
      previous,
      users: metric(userTotal, userCounts),
      workspaces: metric(workspaceTotal, workspaceCounts),
    }
  }

  /** Fetches one extra row to paginate without counting the directory again. */
  async list(kind: 'users' | 'workspaces', page: number) {
    const size = 10
    const options = {
      sort: { createdAt: -1, _id: -1 } as const,
      skip: (page - 1) * size,
      limit: size + 1,
    }
    let items: DirectoryEntry[]
    if (kind === 'users') {
      const users = await this.users
        .find(
          { deletedAt: null },
          'id displayName email avatarUrl createdAt',
          options
        )
        .exec()
      items = users.map((user) => ({
        id: String(user.id),
        name: user.displayName,
        detail: user.email,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      }))
    } else {
      const workspaces = await this.workspaces
        .find({ deletedAt: null }, 'id name ownerId createdAt', options)
        .exec()
      const owners = await this.users
        .find(
          { id: { $in: workspaces.map((w) => w.ownerId) }, deletedAt: null },
          'id displayName email'
        )
        .exec()
      const names = new Map(
        owners.map((owner) => [
          String(owner.id),
          owner.displayName || owner.email,
        ])
      )
      items = workspaces.map((w) => ({
        id: String(w.id),
        name: w.name,
        detail: names.get(w.ownerId) ?? 'Unavailable',
        createdAt: w.createdAt,
      }))
    }
    return { items: items.slice(0, size), hasMore: items.length > size }
  }

  /** Applies directory filters before counting and fetching a stable, bounded page. */
  async listUsers(query: ListUsersQuery) {
    const filter: QueryFilter<UserModel> = {
      deletedAt: null,
      status: { $ne: 'deleted' },
    }
    if (query.status === 'active')
      filter.status = { $nin: ['suspended', 'deleted'] }
    if (query.status === 'suspended') filter.status = 'suspended'
    if (query.verified !== undefined) {
      filter.emailVerified = query.verified ? true : { $ne: true }
    }
    const search = query.search?.trim()
    if (search) {
      const literal = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('\0', '\\x00'),
        'i'
      )
      filter.$or = [{ displayName: literal }, { email: literal }]
    }

    const pageSize = 10
    const total = await this.users.countDocuments(filter).exec()
    const page = Math.min(query.page, Math.max(1, Math.ceil(total / pageSize)))
    const field = query.sort === 'name' ? 'displayName' : query.sort
    const direction = query.order === 'asc' ? 1 : -1
    const users = await this.users
      .find(
        filter,
        'id displayName email avatarUrl status emailVerified createdAt'
      )
      .sort({ [field]: direction, _id: direction })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .exec()
    const items: UserDirectoryEntry[] = users.map((user) => ({
      id: String(user.id),
      name: user.displayName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      status: user.status === 'suspended' ? 'suspended' : 'active',
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
    }))
    return { items, total, page, pageSize }
  }
}
