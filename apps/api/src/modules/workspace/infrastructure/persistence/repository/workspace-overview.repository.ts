import { Injectable } from '@nestjs/common'
import { InjectConnection } from '@nestjs/mongoose'
import { UUID } from 'mongodb'
import { Connection } from 'mongoose'
import type {
  IWorkspaceOverviewRepository,
  WorkspaceOverviewReadModel,
} from '../../../application/ports/workspace-overview.repository'

type StatusCounts = WorkspaceOverviewReadModel['statusCounts']
type DailyTotal = { _id: string; count: number }
type StoryTotals = {
  statuses: { _id: keyof StatusCounts; count: number }[]
  created: DailyTotal[]
  completed: DailyTotal[]
  overdue: WorkspaceOverviewReadModel['overdueStories'][]
  exists: { _id: unknown }[]
}

const openStatuses: (keyof StatusCounts)[] = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
]
const dayMs = 86_400_000

/** Resolves story links within their non-deleted owning team, including archived teams. */
function owningTeam(workspaceId: UUID) {
  return [
    {
      $lookup: {
        from: 'teams',
        localField: 'teamId',
        foreignField: 'id',
        pipeline: [
          { $match: { workspaceId, deletedAt: null } },
          { $project: { _id: 0, key: 1 } },
        ],
        as: 'team',
      },
    },
    { $unwind: '$team' },
  ]
}

/** Groups the selected timestamp into UTC calendar days. */
function dailyTotals(
  field: 'createdAt' | 'completedAt',
  start: Date,
  now: Date
) {
  return [
    { $match: { [field]: { $gte: start, $lte: now } } },
    {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$' + field,
            timezone: 'UTC',
          },
        },
        count: { $sum: 1 },
      },
    },
  ]
}

/** Builds dashboard summaries without loading individual workspace stories. */
@Injectable()
export class MongoWorkspaceOverviewRepository implements IWorkspaceOverviewRepository {
  constructor(@InjectConnection() private readonly db: Connection) {}

  /** Fills missing chart days and combines tenant-scoped reads into one response. */
  async read(
    workspace: string,
    actor: string,
    days: number,
    now: Date
  ): Promise<WorkspaceOverviewReadModel> {
    const workspaceId = new UUID(workspace)
    const userId = new UUID(actor)
    const today = new Date(now)
    today.setUTCHours(0, 0, 0, 0)
    const start = new Date(today.getTime() - (days - 1) * dayMs)
    const active = { workspaceId, status: 'active', deletedAt: null }
    const [
      members,
      invite,
      teamCount,
      projectCount,
      projectExists,
      totals,
      teams,
      projects,
      lateSprints,
    ] = await Promise.all([
      this.db
        .collection('workspace_members')
        .countDocuments({ workspaceId, status: 'active' }),
      this.db
        .collection('workspace_invitations')
        .findOne(
          { workspaceId, status: 'pending', expiresAt: { $gt: now } },
          { projection: { _id: 1 } }
        ),
      this.db.collection('teams').countDocuments(active),
      this.db.collection('projects').countDocuments(active),
      this.db
        .collection('projects')
        .findOne({ workspaceId, deletedAt: null }, { projection: { _id: 1 } }),
      this.storyTotals(workspaceId, start, today, now),
      this.teamRows(workspaceId),
      this.projectRows(workspaceId, today),
      this.lateSprints(workspaceId, userId, today),
    ])

    const statusCounts: StatusCounts = {
      backlog: 0,
      todo: 0,
      in_progress: 0,
      in_review: 0,
    }
    for (const { _id, count } of totals.statuses) statusCounts[_id] = count
    const created = new Map(totals.created.map((row) => [row._id, row.count]))
    const completed = new Map(
      totals.completed.map((row) => [row._id, row.count])
    )
    return {
      counts: {
        members,
        teams: teamCount,
        projects: projectCount,
        openStories: Object.values(statusCounts).reduce(
          (sum, count) => sum + count,
          0
        ),
      },
      statusCounts,
      activity: Array.from({ length: days }, (_, index) => {
        const date = new Date(start.getTime() + index * dayMs)
          .toISOString()
          .slice(0, 10)
        return {
          date,
          created: created.get(date) ?? 0,
          completed: completed.get(date) ?? 0,
        }
      }),
      overdueStories: totals.overdue[0] ?? { count: 0, first: null },
      lateSprints,
      projects,
      teams,
      setup: {
        hasTeammate: members > 1 || !!invite,
        firstTeamKey: teams[0]?.key ?? null,
        hasProject: !!projectExists,
        hasStory: totals.exists.length > 0,
      },
    }
  }

  /** Counts open stories and activity independently of subtasks. */
  private async storyTotals(
    workspaceId: UUID,
    start: Date,
    today: Date,
    now: Date
  ) {
    const [totals] = await this.db
      .collection('work_items')
      .aggregate<StoryTotals>([
        { $match: { workspaceId, type: 'story', deletedAt: null } },
        ...owningTeam(workspaceId),
        {
          $facet: {
            statuses: [
              { $match: { status: { $in: openStatuses } } },
              { $group: { _id: '$status', count: { $sum: 1 } } },
            ],
            overdue: [
              {
                $match: {
                  status: { $in: openStatuses },
                  dueDate: { $lt: today },
                },
              },
              { $sort: { dueDate: 1, key: 1 } },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  first: { $first: { key: '$key', teamKey: '$team.key' } },
                },
              },
              { $unset: '_id' },
            ],
            created: dailyTotals('createdAt', start, now),
            completed: dailyTotals('completedAt', start, now),
            exists: [{ $limit: 1 }, { $project: { _id: 1 } }],
          },
        },
      ])
      .toArray()
    return totals
  }

  /** Returns up to five active teams with their current open story counts. */
  private teamRows(workspaceId: UUID) {
    return this.db
      .collection('teams')
      .aggregate<WorkspaceOverviewReadModel['teams'][number]>([
        { $match: { workspaceId, status: 'active', deletedAt: null } },
        { $sort: { name: 1, key: 1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'work_items',
            localField: 'id',
            foreignField: 'teamId',
            as: 'stories',
            pipeline: [
              {
                $match: {
                  workspaceId,
                  type: 'story',
                  deletedAt: null,
                  status: { $in: openStatuses },
                },
              },
              { $count: 'count' },
            ],
          },
        },
        {
          $project: {
            _id: 0,
            name: 1,
            key: 1,
            openStories: { $ifNull: [{ $first: '$stories.count' }, 0] },
          },
        },
      ])
      .toArray()
  }

  /** Ranks active and paused projects by overdue work. */
  private projectRows(workspaceId: UUID, today: Date) {
    return this.db
      .collection('projects')
      .aggregate<WorkspaceOverviewReadModel['projects'][number]>([
        {
          $match: {
            workspaceId,
            deletedAt: null,
            status: { $in: ['active', 'paused'] },
          },
        },
        {
          $lookup: {
            from: 'work_items',
            localField: 'id',
            foreignField: 'projectId',
            as: 'stories',
            pipeline: [
              {
                $match: {
                  workspaceId,
                  type: 'story',
                  deletedAt: null,
                  status: { $in: openStatuses },
                },
              },
              ...owningTeam(workspaceId),
              {
                $group: {
                  _id: null,
                  open: { $sum: 1 },
                  overdue: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $ne: [{ $ifNull: ['$dueDate', null] }, null] },
                            { $lt: ['$dueDate', today] },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                },
              },
            ],
          },
        },
        {
          $project: {
            _id: 0,
            key: 1,
            name: 1,
            status: 1,
            openStories: { $ifNull: [{ $first: '$stories.open' }, 0] },
            overdueStories: { $ifNull: [{ $first: '$stories.overdue' }, 0] },
          },
        },
        { $sort: { overdueStories: -1, name: 1, key: 1 } },
        { $limit: 5 },
      ])
      .toArray()
  }

  /** Counts late sprints with unfinished work that the actor can inspect. */
  private async lateSprints(workspaceId: UUID, userId: UUID, today: Date) {
    const [summary] = await this.db
      .collection('sprints')
      .aggregate<WorkspaceOverviewReadModel['lateSprints']>([
        {
          $match: {
            workspaceId,
            status: 'active',
            deletedAt: null,
            endDate: { $lt: today },
          },
        },
        ...owningTeam(workspaceId),
        {
          $lookup: {
            from: 'team_members',
            localField: 'teamId',
            foreignField: 'teamId',
            as: 'membership',
            pipeline: [
              {
                $match: {
                  workspaceId,
                  userId,
                  status: 'active',
                  deletedAt: null,
                },
              },
              { $limit: 1 },
              { $project: { _id: 1 } },
            ],
          },
        },
        { $match: { 'membership.0': { $exists: true } } },
        {
          $lookup: {
            from: 'sprint_work_items',
            localField: 'id',
            foreignField: 'sprintId',
            let: { team: '$teamId' },
            as: 'unfinished',
            pipeline: [
              {
                $match: {
                  workspaceId,
                  current: true,
                  $expr: { $eq: ['$teamId', '$$team'] },
                },
              },
              {
                $lookup: {
                  from: 'work_items',
                  localField: 'workItemId',
                  foreignField: 'id',
                  as: 'item',
                  pipeline: [
                    {
                      $match: {
                        workspaceId,
                        deletedAt: null,
                        status: { $in: openStatuses },
                        $expr: { $eq: ['$teamId', '$$team'] },
                      },
                    },
                    { $project: { _id: 1 } },
                  ],
                },
              },
              { $match: { 'item.0': { $exists: true } } },
              { $limit: 1 },
              { $project: { _id: 1 } },
            ],
          },
        },
        { $match: { 'unfinished.0': { $exists: true } } },
        { $sort: { endDate: 1, id: 1 } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            first: { $first: { teamKey: '$team.key' } },
          },
        },
        { $unset: '_id' },
      ])
      .toArray()
    return summary ?? { count: 0, first: null }
  }
}
