import { Inject, Injectable } from '@nestjs/common'
import { OnEvent } from '@nestjs/event-emitter'
import {
  TEAM_MEMBER_REPOSITORY,
  type TeamMemberRepository,
} from '@/modules/team/application/ports/team-member-repository.port'
import { TeamId } from '@/modules/team/domain'
import { WorkspaceId } from '@/modules/workspace/domain'
import {
  REALTIME_PUBLISHER,
  type RealtimePublisher,
} from '@/modules/realtime/application/ports/realtime-publisher.port'
import type { MeetingScope } from '../application/meeting-repository.port'

/** Sends a cache invalidation signal; the authorized HTTP read supplies all meeting data. */
@Injectable()
export class MeetingChangeListener {
  constructor(
    @Inject(TEAM_MEMBER_REPOSITORY)
    private readonly members: TeamMemberRepository,
    @Inject(REALTIME_PUBLISHER) private readonly realtime: RealtimePublisher
  ) {}

  /** Notifies team members after a start or end has been persisted. */
  @OnEvent('meeting.changed')
  async changed(scope: MeetingScope) {
    const members = await this.members.findByWorkspaceIdAndTeamId({
      workspaceId: WorkspaceId.create(scope.workspaceId),
      teamId: TeamId.create(scope.teamId),
    })
    for (const member of members)
      if (member.isActive())
        this.realtime.publishToUser(member.userId.value, 'meetings:changed', {})
  }
}
