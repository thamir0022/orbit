import { UUID } from 'mongodb'
import { createConnection } from 'mongoose'
import { MongoWorkspaceOverviewRepository } from './workspace-overview.repository'

const uri = process.env.ORBIT_TEST_MONGO_URI
const mongoSuite = uri ? describe : describe.skip

/** Exercises tenant isolation, daily counts and sprint visibility with persisted data. */
mongoSuite('workspace overview projection', () => {
  it('counts live workspace stories and restricts overdue sprints to their team members', async () => {
    const db = await createConnection(uri!, {
      dbName: 'orbit_overview_' + new UUID().toHexString().replaceAll('-', ''),
    }).asPromise()
    try {
      const workspaceId = new UUID()
      const userId = new UUID()
      const teamId = new UUID()
      const projectId = new UUID()
      const sprintId = new UUID()
      const id = new UUID()
      const now = new Date('2026-12-18T12:00:00Z')
      const yesterday = new Date('2026-12-17T12:00:00Z')
      await db.collection('teams').insertOne({
        id: teamId,
        workspaceId,
        name: 'Engineering',
        key: 'ENG',
        status: 'active',
      })
      await db.collection('projects').insertOne({
        id: projectId,
        workspaceId,
        name: 'Launch',
        key: 'APP',
        status: 'active',
      })
      await db
        .collection('workspace_members')
        .insertOne({ workspaceId, userId, status: 'active' })
      const story = {
        workspaceId,
        teamId,
        projectId,
        type: 'story',
        status: 'todo',
        createdAt: yesterday,
        dueDate: yesterday,
      }
      await db.collection('work_items').insertMany([
        { ...story, id, key: 'ENG-1' },
        {
          ...story,
          id: new UUID(),
          key: 'ENG-2',
          status: 'done',
          completedAt: now,
        },
        { ...story, type: 'task' },
        { ...story, workspaceId: new UUID() },
        { ...story, deletedAt: now },
      ])
      await db.collection('sprints').insertOne({
        id: sprintId,
        workspaceId,
        teamId,
        status: 'active',
        endDate: yesterday,
      })
      await db.collection('sprint_work_items').insertOne({
        workspaceId,
        teamId,
        sprintId,
        workItemId: id,
        current: true,
      })
      const repo = new MongoWorkspaceOverviewRepository(db)
      const read = () =>
        repo.read(workspaceId.toString(), userId.toString(), 7, now)
      const result = await read()
      expect(result).toMatchObject({
        counts: { members: 1, projects: 1, teams: 1, openStories: 1 },
        overdueStories: { count: 1, first: { teamKey: 'ENG', key: 'ENG-1' } },
        lateSprints: { count: 0, first: null },
        projects: [{ key: 'APP', openStories: 1, overdueStories: 1 }],
        teams: [{ key: 'ENG', openStories: 1 }],
        setup: {
          hasTeammate: false,
          firstTeamKey: 'ENG',
          hasProject: true,
          hasStory: true,
        },
      })
      expect(result.activity).toHaveLength(7)
      expect(result.activity.slice(-2)).toEqual([
        { date: '2026-12-17', created: 2, completed: 0 },
        { date: '2026-12-18', created: 0, completed: 1 },
      ])
      await db
        .collection('team_members')
        .insertOne({ workspaceId, userId, teamId, status: 'active' })
      expect((await read()).lateSprints).toEqual({
        count: 1,
        first: { teamKey: 'ENG' },
      })
    } finally {
      await db.dropDatabase()
      await db.close()
    }
  })
})
