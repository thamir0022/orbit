import { createHash } from 'node:crypto'
import {
  AccessToken,
  RoomServiceClient,
  ServerError,
  TrackSource,
} from 'livekit-server-sdk'
import { DomainException } from '@/shared/domain/exceptions/domain.exception'
import type { MeetingMediaConfig } from '@/shared/infrastructure/config/validation/meeting-media.config'
import type { MeetingMedia } from '../../application/meeting-media.port'

/** Names the conference independently of editable team keys and sprint names. */
function roomName(meetingId: string) {
  return 'orbit-meeting-' + meetingId
}

/** Produces an opaque, room-specific participant ID without exposing Orbit session IDs. */
function participantIdentity(
  meetingId: string,
  userId: string,
  sessionId: string
) {
  return createHash('sha256')
    .update(JSON.stringify([meetingId, userId, sessionId]))
    .digest('base64url')
}

/** Implements scoped admission and room moderation using LiveKit Cloud's server SDK. */
export class LiveKitMeetingMedia implements MeetingMedia {
  private readonly rooms: RoomServiceClient | null

  /** Keeps unconfigured deployments usable without constructing an SDK client. */
  constructor(private readonly config: MeetingMediaConfig | null) {
    this.rooms = config
      ? new RoomServiceClient(
          config.url.replace(/^wss:/, 'https:'),
          config.key,
          config.secret,
          { requestTimeout: 5 }
        )
      : null
  }

  /** Whether this deployment can host meetings. */
  get enabled() {
    return this.config !== null
  }

  /** Gates new admissions while keeping room cleanup available after a pilot ends. */
  admitsWorkspace(workspaceId: string) {
    return this.config?.workspaceIds.has(workspaceId) ?? false
  }

  /** Creates an idempotently named room with a twelve-participant limit. */
  async ensureRoom(meetingId: string) {
    const rooms = this.requireRooms()
    await this.call(() =>
      rooms.createRoom({
        name: roomName(meetingId),
        maxParticipants: 12,
        emptyTimeout: 300,
        departureTimeout: 60,
      })
    )
  }

  /** Limits admission to one room and to microphone, camera and screen sharing. */
  async grant(
    meetingId: string,
    userId: string,
    sessionId: string,
    displayName?: string
  ) {
    if (!this.config) throw this.disabled()
    const credential = new AccessToken(this.config.key, this.config.secret, {
      identity: participantIdentity(meetingId, userId, sessionId),
      name: displayName,
      ttl: '2m',
    })
    credential.addGrant({
      room: roomName(meetingId),
      roomJoin: true,
      canSubscribe: true,
      canPublish: true,
      canPublishData: false,
      canPublishSources: [
        TrackSource.MICROPHONE,
        TrackSource.CAMERA,
        TrackSource.SCREEN_SHARE,
        TrackSource.SCREEN_SHARE_AUDIO,
      ],
    })
    return { serverUrl: this.config.url, token: await credential.toJwt() }
  }

  /** Revokes even recently refreshed participant tokens using an explicit Cloud cutoff. */
  async removeParticipant(
    meetingId: string,
    userId: string,
    sessionId: string
  ) {
    const rooms = this.requireRooms()
    await this.call(() =>
      rooms.removeParticipant(
        roomName(meetingId),
        participantIdentity(meetingId, userId, sessionId),
        {
          revokeTokenTs: BigInt(Math.floor(Date.now() / 1000) + 1),
        }
      )
    )
  }

  /** Treats an already closed conference as a successful end operation. */
  async closeRoom(meetingId: string) {
    const rooms = this.requireRooms()
    await this.call(() => rooms.deleteRoom(roomName(meetingId)), true)
  }

  /** Exposes a stable Orbit error without exposing provider responses or credentials. */
  private async call(action: () => Promise<unknown>, allowMissingRoom = false) {
    try {
      await action()
    } catch (error) {
      if (
        allowMissingRoom &&
        error instanceof ServerError &&
        error.code === 'not_found'
      )
        return
      throw new DomainException({
        code: 'MEETING_MEDIA_UNAVAILABLE',
        message: 'Meeting service is temporarily unavailable',
        statusCode: 503,
      })
    }
  }

  /** Requires configured credentials before making a room management call. */
  private requireRooms() {
    if (!this.rooms) throw this.disabled()
    return this.rooms
  }

  /** Returns a user-safe error for deployments without a meeting provider. */
  private disabled() {
    return new DomainException({
      code: 'MEETINGS_DISABLED',
      message: 'Meetings are disabled on this deployment',
      statusCode: 503,
    })
  }
}
