import type { PipelineStage } from 'mongoose'

// Assignment and work-item joins always recheck the owning team and workspace.
export function lookupAssignedWorkItem(): PipelineStage.Lookup {
  return {
    $lookup: {
      from: 'work_items',
      localField: 'workItemId',
      foreignField: 'id',
      let: { workspace: '$workspaceId', team: '$teamId' },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ['$workspaceId', '$$workspace'] },
                { $eq: ['$teamId', '$$team'] },
              ],
            },
          },
        },
        {
          $project: {
            _id: 0,
            id: 1,
            key: 1,
            type: 1,
            title: 1,
            status: 1,
            storyPoints: 1,
            deletedAt: 1,
          },
        },
      ],
      as: 'workItems',
    },
  }
}

export function sprintCapacityStages(): PipelineStage.FacetPipelineStage[] {
  return [
    {
      $lookup: {
        from: 'sprints',
        let: {
          workspace: '$workspaceId',
          team: '$teamId',
          start: '$startDate',
          sprint: '$id',
        },
        pipeline: [
          {
            $match: {
              status: 'completed',
              deletedAt: null,
              $expr: {
                $and: [
                  { $eq: ['$workspaceId', '$$workspace'] },
                  { $eq: ['$teamId', '$$team'] },
                  {
                    $or: [
                      { $lt: ['$startDate', '$$start'] },
                      {
                        $and: [
                          { $eq: ['$startDate', '$$start'] },
                          { $lt: ['$id', '$$sprint'] },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          },
          { $sort: { startDate: -1, id: -1 } },
          { $limit: 3 },
          {
            $match: {
              'outcome.completed.items': { $exists: true },
              'outcome.scope.items': { $exists: true },
            },
          },
          {
            $project: {
              _id: 0,
              scope: '$outcome.scope',
              completed: '$outcome.completed',
            },
          },
        ],
        as: 'capacityHistory',
      },
    },
    {
      $lookup: {
        from: 'sprint_work_items',
        localField: 'id',
        foreignField: 'sprintId',
        let: { workspace: '$workspaceId', team: '$teamId', status: '$status' },
        pipeline: [
          {
            $match: {
              current: true,
              $expr: {
                $and: [
                  { $in: ['$$status', ['planned', 'active']] },
                  { $eq: ['$workspaceId', '$$workspace'] },
                  { $eq: ['$teamId', '$$team'] },
                ],
              },
            },
          },
          lookupAssignedWorkItem(),
          {
            $set: {
              points: {
                $cond: [
                  { $gt: [{ $size: '$workItems' }, 0] },
                  { $first: '$workItems.storyPoints' },
                  '$assignedSnapshot.points',
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              items: { $sum: 1 },
              points: { $sum: '$points' },
              unestimatedItems: {
                $sum: {
                  $cond: [
                    { $eq: [{ $ifNull: ['$points', null] }, null] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ],
        as: 'liveScope',
      },
    },
    {
      $set: {
        capacityScope: {
          $cond: [
            { $in: ['$status', ['planned', 'active']] },
            {
              $ifNull: [
                { $first: '$liveScope' },
                { items: 0, points: 0, unestimatedItems: 0 },
              ],
            },
            { $ifNull: ['$outcome.scope', null] },
          ],
        },
      },
    },
  ]
}
