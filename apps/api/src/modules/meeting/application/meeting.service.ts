import { Inject, Injectable } from '@nestjs/common'
import {
  MEETING_ADMISSION_LIMIT,
  type MeetingAdmissionLimit,
} from './meeting-admission-limit.port'
import {
  GET_DOCUMENT_USE_CASE,
  type IGetDocumentUseCase,
} from '@/modules/document/application/usecases/get-document'
import {
  AUTH_SERVICE,
  type IAuthService,
} from '@/modules/authentication/application/services/auth.service.interface'
import {
  SPRINT_REPOSITORY,
  type SprintRepository,
} from '@/modules/sprint/application/ports/sprint-repository.port'
import { SprintNotFoundException } from '@/modules/sprint/domain/exceptions'
import { SprintId } from '@/modules/sprint/domain/value-objects/sprint-id.vo'
import {
  TEAM_REPOSITORY,
  type TeamRepository,
} from '@/modules/team/application/ports/team-repository.port'
import {
  TEAM_ACCESS_SERVICE,
  type ITeamAccessService,
} from '@/modules/team/application/services/team-access.service.interface'
import { TeamId } from '@/modules/team/domain'
import {
  TeamInactiveException,
  TeamNotFoundException,
} from '@/modules/team/domain/exceptions'
import { TeamKey } from '@/modules/team/domain/value-objects/team-key.vo'
import {
  USER_REPOSITORY,
  type IUserRepository,
} from '@/modules/user/application'
import { UserId } from '@/modules/user/domain'
import {
  WORKSPACE_REPOSITORY,
  type IWorkspaceRepository,
} from '@/modules/workspace/application'
import { WorkspaceId, WorkspaceStatus } from '@/modules/workspace/domain'
import { DomainException } from '@/shared/domain'
import {
  APPLICATION_EVENT_PUBLISHER,
  type ApplicationEventPublisher,
} from '@/shared/application/events/application-event-publisher.port'
import {
  type Ceremony,
  MeetingClosed,
  MeetingNotFound,
} from '../domain/meeting'
import { MEETING_ISSUANCE, type MeetingIssuance } from './meeting-issuance.port'
import { MEETING_MEDIA, type MeetingMedia } from './meeting-media.port'
import {
  MEETING_REPOSITORY,
  type MeetingRepository,
  type MeetingScope,
} from './meeting-repository.port'

interface Actor {
  workspaceId?: string
  userId: string
  sessionId: string
}

/** Coordinates durable meeting state, scoped media grants and retryable room cleanup. */
@Injectable()
export class MeetingService {
  constructor(
    @Inject(TEAM_REPOSITORY) private readonly teams: TeamRepository,
    @Inject(TEAM_ACCESS_SERVICE) private readonly access: ITeamAccessService,
    @Inject(SPRINT_REPOSITORY) private readonly sprints: SprintRepository,
    @Inject(MEETING_REPOSITORY) private readonly meetings: MeetingRepository,
    @Inject(MEETING_MEDIA) private readonly media: MeetingMedia,
    @Inject(MEETING_ISSUANCE) private readonly issuance: MeetingIssuance,
    @Inject(AUTH_SERVICE) private readonly auth: IAuthService,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(USER_REPOSITORY) private readonly users: IUserRepository,
    @Inject(APPLICATION_EVENT_PUBLISHER)
    private readonly events: ApplicationEventPublisher,
    @Inject(GET_DOCUMENT_USE_CASE)
    private readonly documents: IGetDocumentUseCase,
    @Inject(MEETING_ADMISSION_LIMIT)
    private readonly limit: MeetingAdmissionLimit
  ) {}

  async list(actor: Actor, teamKey: string, sprintId: string) {
    const { scope, canFacilitate } = await this.authorize(actor, teamKey)
    await this.assertSprint(scope, sprintId)
    return {
      meetings: await this.meetings.list(scope, sprintId),
      canFacilitate,
      enabled: this.media.admitsWorkspace(scope.workspaceId),
    }
  }

  async start(
    actor: Actor,
    teamKey: string,
    sprintId: string,
    ceremony: Ceremony
  ) {
    const { scope } = await this.authorize(actor, teamKey, true)
    this.assertEnabled(scope.workspaceId)
    await this.assertSprint(scope, sprintId)
    await this.limit.consume(scope.workspaceId, actor.userId)
    const meeting = await this.meetings.start(
      scope,
      sprintId,
      ceremony,
      actor.userId
    )
    this.events.publish('meeting.changed', scope)
    return meeting
  }

  async get(actor: Actor, teamKey: string, id: string) {
    const { scope } = await this.authorize(actor, teamKey)
    const meeting = await this.meetings.find(scope, id, actor.userId)
    if (!meeting) throw new MeetingNotFound()
    return meeting
  }

  /** Attaches an existing facilitator-owned document without extending document permissions. */
  async linkOutcome(
    actor: Actor,
    teamKey: string,
    id: string,
    documentId: string
  ) {
    const { scope } = await this.authorize(actor, teamKey, true)
    const meeting = await this.requireMeeting(scope, id)
    if (meeting.state !== 'open' || meeting.ceremony !== 'retrospective')
      throw new MeetingClosed()
    await this.documents.execute({
      workspaceId: scope.workspaceId,
      actorId: actor.userId,
      documentId,
    })
    if (!(await this.meetings.linkOutcome(scope, id, actor.userId, documentId)))
      throw new MeetingClosed()
  }

  async join(actor: Actor, teamKey: string, id: string) {
    const { scope } = await this.authorize(actor, teamKey)
    this.assertEnabled(scope.workspaceId)
    const meeting = await this.requireMeeting(scope, id)
    if (meeting.state !== 'open') throw new MeetingClosed()
    await this.limit.consume(scope.workspaceId, actor.userId)
    await this.assertSprint(scope, meeting.sprintId)
    const user = await this.users.findById(UserId.create(actor.userId))
    if (!user) this.deny()
    await this.issuance.record(scope, id, actor.userId, actor.sessionId)
    await this.media.ensureRoom(id)
    await this.assertRoomStillOpen(scope, id)
    await this.assertCurrentActor(actor, teamKey, scope)
    const grant = await this.media.grant(
      id,
      actor.userId,
      actor.sessionId,
      user.displayName
    )
    await this.assertRoomStillOpen(scope, id)
    await this.assertCurrentActor(actor, teamKey, scope)
    return grant
  }

  private async assertRoomStillOpen(scope: MeetingScope, id: string) {
    // A slow room creation may complete after end deleted that room.
    const latest = await this.meetings.find(scope, id)
    if (latest?.state !== 'open') {
      await this.issuance.revokeMeeting(scope, id)
      await this.media.closeRoom(id)
      throw new MeetingClosed()
    }
  }

  private async assertCurrentActor(
    actor: Actor,
    teamKey: string,
    scope: MeetingScope
  ) {
    const { scope: freshScope } = await this.authorize(actor, teamKey)
    if (freshScope.teamId !== scope.teamId) this.deny()
    const session = await this.auth.getSession(actor.sessionId)
    if (
      session?.sid !== actor.sessionId ||
      session.userId !== actor.userId ||
      new Date(session.expiresAt).getTime() <= Date.now()
    )
      this.deny()
  }

  async end(actor: Actor, teamKey: string, id: string) {
    const { scope } = await this.authorize(actor, teamKey, true)
    this.assertEnabled()
    const meeting = await this.meetings.beginEnd(scope, id)
    if (!meeting) throw new MeetingNotFound()
    if (meeting.state === 'ended') return
    await this.issuance.revokeMeeting(scope, id)
    await this.media.closeRoom(id)
    await this.meetings.finishEnd(scope, id)
    this.events.publish('meeting.changed', scope)
  }

  private async requireMeeting(scope: MeetingScope, id: string) {
    const meeting = await this.meetings.find(scope, id)
    if (!meeting) throw new MeetingNotFound()
    return meeting
  }

  private async authorize(actor: Actor, teamKey: string, leadOnly = false) {
    if (!actor.workspaceId) this.deny()
    const workspaceId = WorkspaceId.create(actor.workspaceId)
    const workspace = await this.workspaces.findById(workspaceId)
    if (workspace?.status !== WorkspaceStatus.ACTIVE) this.deny()
    const team = await this.teams.findByWorkspaceIdAndKey({
      workspaceId,
      key: TeamKey.create(teamKey),
    })
    if (!team) throw new TeamNotFoundException()
    if (!team.isActive) throw new TeamInactiveException()
    await this.access.assertMember(team, actor.userId)
    const canFacilitate = team.leadId?.value === actor.userId
    if (leadOnly && !canFacilitate) this.deny()
    return {
      scope: { workspaceId: actor.workspaceId, teamId: team.id.value },
      canFacilitate,
    }
  }

  private async assertSprint(scope: MeetingScope, sprintId: string) {
    const sprint = await this.sprints.findByWorkspaceIdAndTeamIdAndId({
      workspaceId: WorkspaceId.create(scope.workspaceId),
      teamId: TeamId.create(scope.teamId),
      sprintId: SprintId.create(sprintId),
    })
    if (!sprint) throw new SprintNotFoundException()
  }

  private assertEnabled(workspaceId?: string) {
    if (
      !this.media.enabled ||
      (workspaceId && !this.media.admitsWorkspace(workspaceId))
    )
      throw new DomainException({
        code: 'MEETINGS_DISABLED',
        message: 'Meeting calls are unavailable.',
        statusCode: 503,
      })
  }

  private deny(): never {
    throw new DomainException({
      code: 'MEETING_ACCESS_DENIED',
      message: 'Meeting access denied.',
      statusCode: 403,
    })
  }
}
