import { randomUUID } from 'node:crypto'
import {
  WorkspaceId,
  WorkspaceMemberStatus,
  WorkspaceStatus,
} from '@/modules/workspace/domain'
import {
  IWorkspaceMemberRepository,
  IWorkspaceRepository,
} from '@/modules/workspace/application'
import { TeamMemberRepository } from '../ports/team-member-repository.port'
import { TeamRepository } from '../ports/team-repository.port'
import { TeamId } from '../../domain'
import { Team } from '../../domain/entities/team.entity'
import { UserId } from '@/modules/user/domain'
import { TeamAccessService } from './team-access.service'

const workspaceId = WorkspaceId.create(randomUUID())
const ownerId = UserId.create(randomUUID())
const leadId = UserId.create(randomUUID())
const teamId = TeamId.create(randomUUID())
const noLead = { id: teamId, workspaceId, leadId: null } as Team
const led = { id: TeamId.create(randomUUID()), workspaceId, leadId } as Team
const members = {
  findByWorkspaceIdAndTeamIdAndUserId: ({ userId }: { userId: UserId }) =>
    userId.value === leadId.value ? { isActive: () => true } : null,
} as unknown as TeamMemberRepository
const workspaces = {
  findById: () => ({ ownerId, status: WorkspaceStatus.ACTIVE }),
} as unknown as IWorkspaceRepository
const workspaceMembers = {
  findMember: () => ({ status: WorkspaceMemberStatus.ACTIVE }),
} as unknown as IWorkspaceMemberRepository
const teams = {
  findByWorkspaceId: () => [noLead, led],
  findByWorkspaceIdAndId: () => noLead,
} as unknown as TeamRepository
const access = new TeamAccessService(
  members,
  workspaceMembers,
  workspaces,
  teams
)

it('shows the recovery owner the same team sprint they can create', async () => {
  await expect(
    access.assertLead(noLead, ownerId.value)
  ).resolves.toBeUndefined()
  await expect(
    access.assertMemberOrLead(noLead, ownerId.value)
  ).resolves.toBeUndefined()
  await expect(
    access.recoveryTeamIds(workspaceId, ownerId.value)
  ).resolves.toEqual([teamId])
})

it('limits recovery to the workspace owner and teams without a current lead', async () => {
  await expect(
    access.assertMemberOrLead(led, ownerId.value)
  ).rejects.toMatchObject({ httpStatusCode: 403 })
  await expect(
    access.assertMemberOrLead(noLead, randomUUID())
  ).rejects.toMatchObject({ httpStatusCode: 403 })
  await expect(
    access.recoveryTeamIds(workspaceId, leadId.value)
  ).resolves.toEqual([])
})
