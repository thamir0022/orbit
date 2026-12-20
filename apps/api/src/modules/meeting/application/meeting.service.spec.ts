import { MeetingService } from './meeting.service'
import { UuidUtil } from '@/shared/utils'

const workspaceId = UuidUtil.generate()
const sprintId = UuidUtil.generate()
const teamId = UuidUtil.generate()
const actor = { workspaceId, userId: UuidUtil.generate(), sessionId: 'session' }
const open = {
  id: UuidUtil.generate(),
  sprintId,
  state: 'open',
  ceremony: 'review',
}

function setup() {
  const teams = {
    findByWorkspaceIdAndKey: jest.fn().mockResolvedValue({
      id: { value: teamId },
      isActive: true,
      leadId: { value: actor.userId },
    }),
  }
  const access = { assertMember: jest.fn() }
  const sprints = {
    findByWorkspaceIdAndTeamIdAndId: jest.fn().mockResolvedValue({}),
  }
  const meetings = {
    list: jest.fn(),
    linkOutcome: jest.fn(),
    start: jest.fn(),
    ending: jest.fn(),
    find: jest.fn().mockResolvedValue(open),
    beginEnd: jest.fn().mockResolvedValue({ ...open, state: 'ending' }),
    finishEnd: jest.fn(),
  }
  const media = {
    enabled: true,
    admitsWorkspace: jest.fn().mockReturnValue(true),
    ensureRoom: jest.fn(),
    grant: jest.fn(),
    closeRoom: jest.fn(),
  }
  const issuance = { record: jest.fn(), revokeMeeting: jest.fn() }
  const auth = {
    getSession: jest.fn().mockResolvedValue({
      sid: actor.sessionId,
      userId: actor.userId,
      expiresAt: new Date(Date.now() + 60000),
    }),
  }
  const workspaces = {
    findById: jest.fn().mockResolvedValue({ status: 'active' }),
  }
  const users = {
    findById: jest.fn().mockResolvedValue({ displayName: 'Team Lead' }),
  }
  const documents = { execute: jest.fn() }
  const limit = { consume: jest.fn() }
  const service = new MeetingService(
    teams as never,
    access as never,
    sprints as never,
    meetings,
    media as never,
    issuance,
    auth as never,
    workspaces as never,
    users as never,
    { publish: jest.fn(), publishAndWait: jest.fn() },
    documents,
    limit
  )
  return {
    documents,
    limit,
    service,
    teams,
    access,
    sprints,
    meetings,
    media,
    issuance,
    auth,
    workspaces,
  }
}

describe('sprint meeting lifecycle', () => {
  it('checks document access before attaching retrospective notes', async () => {
    const { service, meetings, documents } = setup()
    meetings.find.mockResolvedValue({ ...open, ceremony: 'retrospective' })
    documents.execute.mockRejectedValue(new Error('private document'))
    await expect(
      service.linkOutcome(actor, 'ENG', open.id, 'notes')
    ).rejects.toThrow('private document')
    expect(meetings.linkOutcome).not.toHaveBeenCalled()
  })

  it('limits admission before recording or issuing a grant', async () => {
    const { service, limit, media, issuance } = setup()
    limit.consume.mockRejectedValue(new Error('limit reached'))
    await expect(service.join(actor, 'ENG', open.id)).rejects.toThrow(
      'limit reached'
    )
    expect(issuance.record).not.toHaveBeenCalled()
    expect(media.ensureRoom).not.toHaveBeenCalled()
  })

  it('keeps workspaces outside the pilot from creating rooms', async () => {
    const { service, meetings, media } = setup()
    media.admitsWorkspace.mockReturnValue(false)
    await expect(
      service.start(actor, 'ENG', sprintId, 'review')
    ).rejects.toThrow()
    expect(meetings.start).not.toHaveBeenCalled()
  })

  it('rejects a non-lead before creating or ending a room', async () => {
    const { service, meetings, media } = setup()
    const member = { ...actor, userId: 'member' }
    await expect(
      service.start(member, 'ENG', sprintId, 'review')
    ).rejects.toThrow()
    await expect(service.end(member, 'ENG', open.id)).rejects.toThrow()
    expect(meetings.start).not.toHaveBeenCalled()
    expect(media.closeRoom).not.toHaveBeenCalled()
  })

  it('rejects a removed member before looking up the meeting', async () => {
    const { service, access, meetings, media } = setup()
    access.assertMember.mockRejectedValue(new Error('removed'))
    await expect(service.join(actor, 'ENG', open.id)).rejects.toThrow('removed')
    expect(meetings.find).not.toHaveBeenCalled()
    expect(media.grant).not.toHaveBeenCalled()
  })

  it('refuses reads across sprint scopes', async () => {
    const { service, sprints, meetings } = setup()
    sprints.findByWorkspaceIdAndTeamIdAndId.mockResolvedValue(null)
    await expect(service.list(actor, 'ENG', sprintId)).rejects.toThrow()
    expect(meetings.list).not.toHaveBeenCalled()
  })

  it('leaves cleanup retryable when room deletion fails', async () => {
    const { service, meetings, media } = setup()
    media.closeRoom.mockRejectedValueOnce(new Error('unavailable'))
    await expect(service.end(actor, 'ENG', open.id)).rejects.toThrow(
      'unavailable'
    )
    expect(meetings.finishEnd).not.toHaveBeenCalled()
    await service.end(actor, 'ENG', open.id)
    expect(meetings.finishEnd).toHaveBeenCalledWith(
      { workspaceId, teamId },
      open.id
    )
  })

  it('discards a grant racing with end and cleans up the room', async () => {
    const { service, meetings, media } = setup()
    meetings.find
      .mockResolvedValueOnce(open)
      .mockResolvedValueOnce(open)
      .mockResolvedValueOnce({ ...open, state: 'ending' })
    await expect(service.join(actor, 'ENG', open.id)).rejects.toThrow()
    expect(media.closeRoom).toHaveBeenCalledWith(open.id)
  })

  it('issues credentials for the authenticated session and team', async () => {
    const { service, media, issuance, meetings } = setup()
    media.grant.mockResolvedValue({
      token: 'test-grant',
      serverUrl: 'wss://example.test',
    })
    await expect(service.join(actor, 'ENG', open.id)).resolves.toEqual({
      token: 'test-grant',
      serverUrl: 'wss://example.test',
    })
    expect(issuance.record).toHaveBeenCalledWith(
      { workspaceId, teamId },
      open.id,
      actor.userId,
      actor.sessionId
    )
    expect(meetings.find).toHaveBeenCalledWith({ workspaceId, teamId }, open.id)
    expect(media.grant).toHaveBeenCalledWith(
      open.id,
      actor.userId,
      actor.sessionId,
      'Team Lead'
    )
  })

  it('discards a grant when the session is revoked during issuance', async () => {
    const { service, media, auth } = setup()
    media.grant.mockImplementation(() =>
      auth.getSession.mockResolvedValue(null)
    )
    await expect(service.join(actor, 'ENG', open.id)).rejects.toThrow(
      'Meeting access denied'
    )
  })

  it('checks availability before writing', async () => {
    const { service, meetings, media } = setup()
    media.enabled = false
    await expect(
      service.start(actor, 'ENG', sprintId, 'review')
    ).rejects.toThrow()
    expect(meetings.start).not.toHaveBeenCalled()
  })
})
