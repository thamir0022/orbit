import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { SessionMapper } from '@/modules/authentication/application/mappers'
import {
  AUTH_SERVICE,
  type IAuthService,
} from '@/modules/authentication/application/services/auth.service.interface'
import { AccountNotFoundException, UserId } from '@/modules/user/domain'
import type { UpdateProfileProps } from '@/modules/user/domain/interfaces/update-profile.interface'
import {
  DASHBOARD_READER,
  type DashboardReader,
  type DirectoryStatus,
} from './dashboard-reader'

export interface AdminProfileChanges extends UpdateProfileProps {
  status?: DirectoryStatus
}

export const ADMIN_PROFILE_WRITER = Symbol('ADMIN_PROFILE_WRITER')
export interface AdminProfileWriter {
  updateProfile(id: string, changes: AdminProfileChanges): Promise<boolean>
}

/** Manages directory accounts and exposes public device information for active sessions. */
@Injectable()
export class AdminUserAccounts {
  constructor(
    @Inject(ADMIN_PROFILE_WRITER) private readonly writer: AdminProfileWriter,
    @Inject(DASHBOARD_READER)
    private readonly reader: Pick<DashboardReader, 'userDetails'>,
    @Inject(AUTH_SERVICE)
    private readonly auth: Pick<
      IAuthService,
      | 'getAllUserSession'
      | 'getSessionByPublicId'
      | 'revokeSession'
      | 'revokeAllUserSessions'
    >
  ) {}

  /** Saves only supplied fields and invalidates all sessions when suspending an account. */
  async update(actorId: string, id: string, changes: AdminProfileChanges) {
    if (!Object.values(changes).some((value) => value !== undefined))
      throw new BadRequestException('Choose a field to update.')
    if (
      actorId.toLowerCase() === id.toLowerCase() &&
      changes.status === 'suspended'
    )
      throw new BadRequestException(
        'You cannot suspend your own admin account.'
      )
    if (!(await this.writer.updateProfile(id, changes)))
      throw new AccountNotFoundException()
    if (changes.status === 'suspended')
      await this.auth.revokeAllUserSessions(UserId.fromString(id.toLowerCase()))
    const updated = await this.reader.userDetails(id)
    if (!updated) throw new AccountNotFoundException()
    return updated
  }

  /** Lists unexpired devices in most-recently-active order without returning session credentials. */
  async sessions(id: string, currentSessionId: string) {
    const user = await this.requireUser(id)
    const sessions = await this.auth.getAllUserSession(user.id)
    const now = Date.now()
    return (sessions ?? [])
      .filter((session) => new Date(session.expiresAt).getTime() > now)
      .sort(
        (a, b) =>
          new Date(b.lastActiveAt).getTime() -
          new Date(a.lastActiveAt).getTime()
      )
      .map((session) => ({
        ...SessionMapper.toActiveSession(session, currentSessionId),
        expiresAt: session.expiresAt,
      }))
  }

  /** Resolves a device inside the selected account, or signs out all its devices. */
  async revokeSessions(
    id: string,
    actor: { userId: string; sessionId: string },
    publicId?: string
  ) {
    const user = await this.requireUser(id)
    if (publicId === undefined) {
      await this.auth.revokeAllUserSessions(UserId.fromString(user.id))
      return { currentSessionRevoked: actor.userId.toLowerCase() === user.id }
    }
    const session = await this.auth.getSessionByPublicId({
      userId: user.id,
      publicId: publicId.toLowerCase(),
    })
    if (
      !session ||
      session.userId !== user.id ||
      new Date(session.expiresAt).getTime() <= Date.now()
    )
      throw new NotFoundException('This session is no longer active.')
    await this.auth.revokeSession(session.sid)
    return { currentSessionRevoked: session.sid === actor.sessionId }
  }

  /** Restricts session operations to accounts visible in the admin directory. */
  private async requireUser(id: string) {
    const user = await this.reader.userDetails(id.toLowerCase())
    if (!user) throw new AccountNotFoundException()
    return user
  }
}
