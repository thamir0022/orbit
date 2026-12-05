import { RoleNotFoundException } from '@/modules/authorization/domain/exception/authorization.exception'
import type { Role } from '@/modules/authorization/domain/entities/role.entity'
import { RoleScope } from '@/modules/authorization/domain/enums/role-scope.enum'
import { RoleStatus } from '@/modules/authorization/domain/enums/role-status.enum'
import type { WorkspaceId } from '../../domain'

export function assertAssignableMemberRole(
  role: Role | null,
  workspaceId: WorkspaceId
): asserts role is Role {
  if (
    !role ||
    role.status !== RoleStatus.ACTIVE ||
    role.scope !== RoleScope.WORKSPACE ||
    (!role.isPredefined && !workspaceId.equals(role.workspaceId))
  ) {
    throw new RoleNotFoundException()
  }
}
