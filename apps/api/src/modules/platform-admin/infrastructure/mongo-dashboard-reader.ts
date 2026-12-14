import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, type PipelineStage, type QueryFilter } from 'mongoose'
import { UserModel } from '@/modules/user/infrastructure/persistence/schema/user.schema'
import { UserPreferences } from '@/modules/user/domain'
import { WorkspaceSettings } from '@/modules/workspace/domain'
import { WorkspaceMemberModel } from '@/modules/workspace/infrastructure/persistence/schema/workspace-member.schema'
import type {
  AdminWorkspaceChanges,
  AdminWorkspaceDetails,
  AdminWorkspaceMember,
  AdminWorkspaces,
} from '../application/admin-workspaces'
import type {
  AdminProfileChanges,
  AdminProfileWriter,
} from '../application/admin-user-accounts'
import { WorkspaceStatus } from '@/modules/workspace/domain/enums/workspace-status.enum'
import {
  type WorkspaceDocument,
  WorkspaceModel,
} from '@/modules/workspace/infrastructure/persistence/schema/workspace.schema'
import type {
  AdminUserDetails,
  DashboardReader,
  DirectoryEntry,
  DirectoryStatus,
  ListUsersQuery,
  ListWorkspacesQuery,
  UserDirectoryEntry,
  WorkspaceDirectoryEntry,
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

/** Matches the supplied text literally, including regex metacharacters. */
function directorySearch(search?: string) {
  const trimmed = search?.trim()
  if (!trimmed) return undefined
  return new RegExp(
    trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('\0', '\\x00'),
    'i'
  )
}

/** Keeps empty directories on page one and stale page links within range. */
function directoryPage(requested: number, total: number) {
  const pageSize = 10
  const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)))
  return { page, pageSize }
}

/** Older records without a status are active. Deleted records are always hidden. */
function directoryStatusFilter(status?: DirectoryStatus) {
  if (status === 'active')
    return { $nin: [WorkspaceStatus.SUSPENDED, WorkspaceStatus.DELETED] }
  if (status === 'suspended') return WorkspaceStatus.SUSPENDED
  return { $ne: WorkspaceStatus.DELETED }
}

const workspaceDetailFields = [
  'id name slug ownerId planId subscriptionId trialEndsAt companySize companyType',
  'status createdAt updatedAt settings',
  'location.country location.state location.city location.addressLine1 location.addressLine2 location.postalCode',
  'contactInfo.phone contactInfo.email contactInfo.website contactInfo.linkedin contactInfo.twitter contactInfo.github',
  'verification.status verification.method verification.verifiedAt',
].join(' ')

/** Reads platform reporting and directory data from MongoDB. */
@Injectable()
export class MongoDashboardReader
  implements DashboardReader, AdminProfileWriter, AdminWorkspaces
{
  constructor(
    @InjectModel(UserModel.name) private readonly users: Model<UserModel>,
    @InjectModel(WorkspaceModel.name)
    private readonly workspaces: Model<WorkspaceModel>,
    @InjectModel(WorkspaceMemberModel.name)
    private readonly members: Model<WorkspaceMemberModel>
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
      const names = await this.ownerNames(workspaces)
      items = workspaces.map((w) => ({
        id: String(w.id),
        name: w.name,
        detail: names.get(w.ownerId) ?? 'Unavailable',
        createdAt: w.createdAt,
      }))
    }
    return { items: items.slice(0, size), hasMore: items.length > size }
  }

  /** Resolves visible account data for one page of owners or members. */
  private async directoryAccounts(ids: string[]) {
    const accounts = await this.users
      .find(
        { id: { $in: ids }, deletedAt: null, status: directoryStatusFilter() },
        'id displayName email'
      )
      .exec()
    return new Map(accounts.map((user) => [String(user.id), user]))
  }

  private async ownerNames(workspaces: Pick<WorkspaceModel, 'ownerId'>[]) {
    const accounts = await this.directoryAccounts(
      workspaces.map((w) => w.ownerId)
    )
    return new Map(
      Array.from(accounts, ([id, owner]) => [
        id,
        owner.displayName || owner.email,
      ])
    )
  }

  /** Patches the chosen fields atomically while excluding deleted accounts. */
  async updateProfile(id: string, changes: AdminProfileChanges) {
    const result = await this.users
      .updateOne(
        { id, deletedAt: null, status: directoryStatusFilter() },
        { $set: changes },
        { runValidators: true }
      )
      .exec()
    return result.matchedCount === 1
  }

  /** Loads one directory account using only fields needed by the detail page. */
  async userDetails(id: string): Promise<AdminUserDetails | null> {
    const user = await this.users
      .findOne(
        { id, deletedAt: null, status: directoryStatusFilter() },
        'id displayName firstName lastName email avatarUrl status createdAt updatedAt lastLoginAt authProvider emailVerified hasPassword passwordUpdatedAt mfaEnabled loginAttempts lockedUntil timezone locale preferences.theme preferences.notifications.email preferences.notifications.push preferences.notifications.inApp'
      )
      .exec()
    if (!user) return null
    const defaults = UserPreferences.createDefault()
    const notifications = user.preferences?.notifications
    return {
      id: String(user.id),
      name: user.displayName,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      status: user.status === 'suspended' ? 'suspended' : 'active',
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
      authProvider: user.authProvider,
      emailVerified: user.emailVerified,
      hasPassword: user.hasPassword,
      passwordUpdatedAt: user.passwordUpdatedAt,
      mfaEnabled: user.mfaEnabled,
      loginAttempts: user.loginAttempts,
      lockedUntil: user.lockedUntil,
      timezone: user.timezone || defaults.timezone,
      locale: user.locale || defaults.locale,
      preferences: {
        theme: user.preferences?.theme ?? defaults.preferences.theme,
        notifications: {
          ...defaults.preferences.notifications,
          ...notifications,
        },
      },
    }
  }

  /** Applies directory filters before counting and fetching a stable, bounded page. */
  async listUsers(query: ListUsersQuery) {
    const filter: QueryFilter<UserModel> = {
      deletedAt: null,
      status: directoryStatusFilter(query.status),
    }
    if (query.verified !== undefined) {
      filter.emailVerified = query.verified ? true : { $ne: true }
    }
    const literal = directorySearch(query.search)
    if (literal) filter.$or = [{ displayName: literal }, { email: literal }]

    const total = await this.users.countDocuments(filter).exec()
    const { page, pageSize } = directoryPage(query.page, total)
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

  /** Lists live workspaces and resolves owner details only for the requested page. */
  async listWorkspaces(query: ListWorkspacesQuery) {
    const filter: QueryFilter<WorkspaceModel> = {
      deletedAt: null,
      status: directoryStatusFilter(query.status),
    }
    const literal = directorySearch(query.search)
    if (literal) filter.$or = [{ name: literal }, { slug: literal }]

    const total = await this.workspaces.countDocuments(filter).exec()
    const { page, pageSize } = directoryPage(query.page, total)
    const direction = query.order === 'asc' ? 1 : -1
    const workspaces = await this.workspaces
      .find(filter, 'id name slug ownerId status createdAt')
      .sort({ [query.sort]: direction, _id: direction })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .exec()
    const names = await this.ownerNames(workspaces)
    const items: WorkspaceDirectoryEntry[] = workspaces.map((w) => ({
      id: String(w.id),
      name: w.name,
      slug: w.slug,
      ownerName: names.get(w.ownerId) ?? 'Unavailable',
      status: w.status === WorkspaceStatus.SUSPENDED ? 'suspended' : 'active',
      createdAt: w.createdAt,
    }))
    return { items, total, page, pageSize }
  }

  private async workspaceProfile(
    workspace: WorkspaceDocument
  ): Promise<AdminWorkspaceDetails> {
    const names = await this.ownerNames([workspace])
    const { settings, location, contactInfo, verification } =
      workspace.toObject()
    return {
      id: String(workspace.id),
      name: workspace.name,
      slug: workspace.slug,
      ownerId: workspace.ownerId,
      ownerName: names.get(workspace.ownerId) ?? 'Unavailable',
      status:
        workspace.status === WorkspaceStatus.SUSPENDED ? 'suspended' : 'active',
      createdAt: workspace.createdAt,
      updatedAt: workspace.updatedAt,
      planId: workspace.planId,
      subscriptionId: workspace.subscriptionId,
      trialEndsAt: workspace.trialEndsAt,
      companySize: workspace.companySize,
      companyType: workspace.companyType,
      settings: WorkspaceSettings.fromPersistence(settings).toPrimitives(),
      location: location ?? {},
      contactInfo: contactInfo ?? {},
      verification: {
        ...verification,
        status: verification?.status ?? 'pending',
      },
    }
  }

  /** Loads one live workspace, including historical records with partial settings. */
  async workspaceDetails(id: string) {
    const workspace = await this.workspaces
      .findOne(
        { id, deletedAt: null, status: directoryStatusFilter() },
        workspaceDetailFields
      )
      .exec()
    return workspace ? this.workspaceProfile(workspace) : null
  }

  /** Returns the document produced by the partial update, including its stable slug. */
  async updateWorkspace(id: string, changes: AdminWorkspaceChanges) {
    const workspace = await this.workspaces
      .findOneAndUpdate(
        { id, deletedAt: null, status: directoryStatusFilter() },
        { $set: changes },
        {
          returnDocument: 'after',
          runValidators: true,
          projection: workspaceDetailFields,
        }
      )
      .exec()
    return workspace ? this.workspaceProfile(workspace) : null
  }

  /** Lists live memberships and resolves visible profiles only for the selected page. */
  async workspaceMembers(id: string, requestedPage: number) {
    const workspace = await this.workspaces.exists({
      id,
      deletedAt: null,
      status: directoryStatusFilter(),
    })
    if (!workspace) return null
    const filter = {
      workspaceId: id,
      deletedAt: null,
      status: directoryStatusFilter(),
    }
    const total = await this.members.countDocuments(filter).exec()
    const { page, pageSize } = directoryPage(requestedPage, total)
    const members = await this.members
      .find(filter, 'userId joinedAt status')
      .sort({ joinedAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .exec()
    const accounts = await this.directoryAccounts(
      members.map((member) => String(member.userId))
    )
    const items: AdminWorkspaceMember[] = members.map((member) => {
      const userId = String(member.userId)
      const user = accounts.get(userId)
      return {
        userId,
        name: user?.displayName || user?.email || 'Unavailable',
        email: user?.email,
        status: member.status === 'suspended' ? 'suspended' : 'active',
        joinedAt: member.joinedAt ?? undefined,
      }
    })
    return { items, total, page, pageSize }
  }
}
