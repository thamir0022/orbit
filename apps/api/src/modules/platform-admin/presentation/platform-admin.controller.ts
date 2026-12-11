import {
  Controller,
  Get,
  Header,
  Inject,
  Query,
  UseGuards,
} from '@nestjs/common'
import { PlatformAdminGuard } from '@/modules/subscription/presentation/guards/platform-admin.guard'
import {
  GET_CURRENT_USER,
  type IGetCurrentUserUseCase,
} from '@/modules/user/application/usecases/current-user.interface'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import {
  DASHBOARD_READER,
  type DashboardReader,
} from '../application/dashboard-reader'
import { ListUsersQueryDto } from './list-users.query'

/** Serves the platform administrator's profile and account directory. */
@Controller('platform-admin')
@UseGuards(PlatformAdminGuard)
export class PlatformAdminController {
  constructor(
    @Inject(GET_CURRENT_USER)
    private readonly getCurrentUser: IGetCurrentUserUseCase,
    @Inject(DASHBOARD_READER) private readonly reader: DashboardReader
  ) {}

  /** Returns the administrator authenticated by the global access-token guard. */
  @Get('me')
  @Header('Cache-Control', 'private, no-store')
  me(@CurrentAuth('userId') userId: string) {
    return this.getCurrentUser.execute({ userId })
  }

  /** Lists accounts across workspaces for an authenticated platform administrator. */
  @Get('users')
  @Header('Cache-Control', 'private, no-store')
  users(@Query() query: ListUsersQueryDto) {
    const { status, verified } = query
    return this.reader.listUsers({
      ...query,
      status:
        status === 'active' || status === 'suspended' ? status : undefined,
      verified: verified === undefined ? undefined : verified === 'true',
    })
  }
}
