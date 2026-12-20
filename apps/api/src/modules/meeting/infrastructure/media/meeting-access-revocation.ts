import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common'
import { OnEvent } from '@nestjs/event-emitter'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import {
  ACCESS_WITHDRAWN,
  type WithdrawnAccess,
} from '@/shared/application/events/access-withdrawn'
import {
  AUTH_SERVICE,
  type IAuthService,
} from '@/modules/authentication/application/services/auth.service.interface'
import {
  TEAM_REPOSITORY,
  type TeamRepository,
} from '@/modules/team/application/ports/team-repository.port'
import {
  TEAM_ACCESS_SERVICE,
  type ITeamAccessService,
} from '@/modules/team/application/services/team-access.service.interface'
import { TeamId } from '@/modules/team/domain/value-objects/team-id.vo'
import {
  WORKSPACE_REPOSITORY,
  type IWorkspaceRepository,
} from '@/modules/workspace/application'
import { WorkspaceId, WorkspaceStatus } from '@/modules/workspace/domain'
import { MEETING_ISSUANCE } from '../../application/meeting-issuance.port'
import {
  MEETING_MEDIA,
  type MeetingMedia,
} from '../../application/meeting-media.port'
import {
  MEETING_REPOSITORY,
  type MeetingRepository,
} from '../../application/meeting-repository.port'
import {
  GRANT_CHECK_INTERVAL_MS,
  MeetingGrantRegistry,
} from './meeting-grant.registry'
import { MeetingGrantModel } from './meeting-grant.schema'

/** Ejects revoked identities immediately. Rechecks recover missed events and Redis session expiry. */
@Injectable()
export class MeetingAccessRevocation
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(MeetingAccessRevocation.name)
  private timer?: ReturnType<typeof setInterval>
  private running = false

  constructor(
    @Inject(MEETING_ISSUANCE) private readonly registry: MeetingGrantRegistry,
    @InjectModel(MeetingGrantModel.name)
    private readonly grants: Model<MeetingGrantModel>,
    @Inject(MEETING_MEDIA) private readonly media: MeetingMedia,
    @Inject(AUTH_SERVICE) private readonly auth: IAuthService,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: IWorkspaceRepository,
    @Inject(TEAM_REPOSITORY) private readonly teams: TeamRepository,
    @Inject(TEAM_ACCESS_SERVICE) private readonly access: ITeamAccessService,
    @Inject(MEETING_REPOSITORY) private readonly meetings: MeetingRepository
  ) {}

  onApplicationBootstrap() {
    if (!this.media.enabled) return
    this.timer = setInterval(
      () => void this.reconcile(),
      GRANT_CHECK_INTERVAL_MS
    )
    this.timer.unref()
    void this.reconcile()
  }

  onApplicationShutdown() {
    clearInterval(this.timer)
  }

  /** Uses user-global scope only for the specific authentication sessions being withdrawn. */
  @OnEvent(ACCESS_WITHDRAWN)
  async handle(event: WithdrawnAccess) {
    if (!this.media.enabled) return
    const scope =
      'sessionIds' in event
        ? { userId: event.userId, sessionId: { $in: event.sessionIds } }
        : event
    try {
      await this.registry.revokeWhere(scope)
    } catch {
      this.logger.error(
        'Meeting access revocation failed. The reconciliation worker will retry.'
      )
    }
  }

  private async reconcile() {
    if (this.running) return
    this.running = true
    try {
      // Admission was already closed durably, so an interrupted end can resume safely.
      for await (const { id, workspaceId, teamId } of this.meetings.ending()) {
        const scope = { workspaceId, teamId }
        try {
          await this.registry.revokeMeeting(scope, id)
          await this.media.closeRoom(id)
          await this.meetings.finishEnd(scope, id)
        } catch {
          this.logger.warn('Meeting room closure will be retried.')
        }
      }
      const due = this.grants
        .find({ nextCheckAt: { $lte: new Date() } })
        .sort({ nextCheckAt: 1 })
        .lean()
        .cursor()
      for await (const row of due) {
        try {
          if (row.pending) await this.registry.evict(row)
          else if (!(await this.isAuthorized(row))) {
            await this.registry.revokeWhere({
              _id: row._id,
              generation: row.generation,
            })
          } else {
            await this.grants.updateOne(
              { _id: row._id, generation: row.generation, pending: false },
              {
                $set: {
                  nextCheckAt: new Date(Date.now() + GRANT_CHECK_INTERVAL_MS),
                },
              }
            )
          }
        } catch {
          this.logger.error(
            'Meeting grant reconciliation failed. The grant remains queued.'
          )
        }
      }
    } catch {
      this.logger.error(
        'Meeting grant queue unavailable. The reconciliation worker will retry.'
      )
    } finally {
      this.running = false
    }
  }

  private async isAuthorized(row: MeetingGrantModel) {
    if (!this.media.admitsWorkspace(row.workspaceId)) return false
    const workspaceId = WorkspaceId.fromString(row.workspaceId)
    const teamId = TeamId.fromString(row.teamId)
    const [session, workspace, team, meeting] = await Promise.all([
      this.auth.getSession(row.sessionId),
      this.workspaces.findById(workspaceId),
      this.teams.findByWorkspaceIdAndId(workspaceId, teamId),
      this.meetings.find(
        { workspaceId: row.workspaceId, teamId: row.teamId },
        row.meetingId
      ),
    ])
    if (
      session?.userId !== row.userId ||
      new Date(session.expiresAt).getTime() <= Date.now()
    )
      return false
    if (
      workspace?.status !== WorkspaceStatus.ACTIVE ||
      !team?.isActive ||
      meeting?.state !== 'open'
    )
      return false
    return this.access.isActiveMember(team, row.userId)
  }
}
