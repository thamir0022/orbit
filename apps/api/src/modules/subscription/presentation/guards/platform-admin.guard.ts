import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import {
  USER_ROLE_REPOSITORY,
  type UserRoleRepository,
} from '@/modules/authorization/application/repositories/user-role.repository'
import { RoleScope } from '@/modules/authorization/domain/enums/role-scope.enum'
import { RoleStatus } from '@/modules/authorization/domain/enums/role-status.enum'
import { SystemRole } from '@/modules/authorization/domain/enums/system-role.enum'
import { UserId } from '@/modules/user/domain'
import type { AuthenticatedRequest } from '@/shared/domain/types'

/** Authorizes the global role assignment for the identity verified by the session guard. */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(
    @Inject(USER_ROLE_REPOSITORY) private readonly roles: UserRoleRepository
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>()
    if (!auth?.userId) throw new UnauthorizedException()
    const assignment = await this.roles.findRoleDetailsByUserId(
      UserId.fromString(auth.userId)
    )
    const role = assignment?.roleDetails
    if (
      role?.name !== SystemRole.PLATFORM_ADMIN ||
      role.scope !== RoleScope.SYSTEM ||
      role.status !== RoleStatus.ACTIVE ||
      !role.isPredefined
    ) {
      throw new ForbiddenException('Platform administrator access is required')
    }
    return true
  }
}
