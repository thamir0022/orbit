import { RoleId } from '@/modules/authorization/domain/value-objects/role-id.vo'
import { Email, UserId } from '@/modules/user/domain'
import { WorkspaceInvitationStatus } from '../enums'
import {
  WorkspaceInvitationAlreadyAcceptedException,
  WorkspaceInvitationDeclinedException,
  WorkspaceInvitationExpiredException,
  WorkspaceInvitationRevokedException,
} from '../exceptions/workspace.exception'
import { WorkspaceId, WorkspaceInvitationId } from '../value-objects'
import { WorkspaceInvitation } from './workspace-invitation.entity'

describe('workspace invitation decline', () => {
  const props = {
    id: WorkspaceInvitationId.create(),
    workspaceId: WorkspaceId.create(),
    email: Email.create('invitee@example.org').value,
    roleId: RoleId.create(),
    invitedBy: UserId.create(),
    tokenHash: 'test-hash',
    createdAt: new Date(0),
    updatedAt: new Date(0),
  }

  it('declines a live invitation and blocks subsequent acceptance', () => {
    const invitation = WorkspaceInvitation.create(props)
    invitation.reject()
    expect(invitation.status).toBe(WorkspaceInvitationStatus.DECLINED)
    expect(() => invitation.accept(props.email)).toThrow(
      WorkspaceInvitationDeclinedException
    )
  })

  it.each([
    [WorkspaceInvitationStatus.PENDING, WorkspaceInvitationExpiredException],
    [WorkspaceInvitationStatus.EXPIRED, WorkspaceInvitationExpiredException],
    [
      WorkspaceInvitationStatus.ACCEPTED,
      WorkspaceInvitationAlreadyAcceptedException,
    ],
    [WorkspaceInvitationStatus.REVOKED, WorkspaceInvitationRevokedException],
    [WorkspaceInvitationStatus.DECLINED, WorkspaceInvitationDeclinedException],
  ] as const)(
    'preserves the %s outcome after the deadline',
    (status, error) => {
      const invitation = WorkspaceInvitation.reconstitute({
        ...props,
        status,
        expiresAt: new Date(0),
      })
      expect(() => invitation.reject()).toThrow(error)
      expect(invitation.status).toBe(status)
    }
  )
})
