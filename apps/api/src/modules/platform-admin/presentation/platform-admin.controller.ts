import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common'
import { PlatformAdminGuard } from '@/modules/subscription/presentation/guards/platform-admin.guard'
import { AccountNotFoundException } from '@/modules/user/domain'
import {
  GET_CURRENT_USER,
  type IGetCurrentUserUseCase,
} from '@/modules/user/application/usecases/current-user.interface'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import {
  DASHBOARD_READER,
  type DashboardReader,
} from '../application/dashboard-reader'
import { selectedStatus } from './directory.query'
import { ListUsersQueryDto } from './list-users.query'
import { ListWorkspacesQueryDto } from './list-workspaces.query'

/** Serves the platform administrator's profile, user directory, and workspace directory. */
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
    const { verified } = query
    return this.reader.listUsers({
      ...query,
      status: selectedStatus(query.status),
      verified: verified === undefined ? undefined : verified === 'true',
    })
  }

  /** Returns the selected account, including suspended users visible in the directory. */
  @Get('users/:id')
  @Header('Cache-Control', 'private, no-store')
  async userDetails(@Param('id', ParseUUIDPipe) id: string) {
    const user = await this.reader.userDetails(id)
    if (!user) throw new AccountNotFoundException()
    return user
  }

  /** Returns a filtered page of workspaces for the platform administrator. */
  @Get('workspaces')
  @Header('Cache-Control', 'private, no-store')
  workspaces(@Query() query: ListWorkspacesQueryDto) {
    return this.reader.listWorkspaces({
      ...query,
      status: selectedStatus(query.status),
    })
  }
}
