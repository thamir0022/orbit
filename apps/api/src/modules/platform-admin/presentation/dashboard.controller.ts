import {
  Controller,
  Get,
  Header,
  Inject,
  Query,
  UseGuards,
} from '@nestjs/common'
import { Type } from 'class-transformer'
import { IsIn, IsInt, Max, Min } from 'class-validator'
import { PlatformAdminGuard } from '@/modules/subscription/presentation/guards/platform-admin.guard'
import {
  DASHBOARD_READER,
  type DashboardReader,
} from '../application/dashboard-reader'
import { periods, type DashboardPeriod } from '../application/dashboard-metrics'

class MetricsQuery {
  @IsIn(periods)
  period: DashboardPeriod = 'this-month'
}

class DirectoryQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  page = 1
}

@Controller('platform-admin/dashboard')
@UseGuards(PlatformAdminGuard)
export class DashboardController {
  constructor(
    @Inject(DASHBOARD_READER) private readonly reader: DashboardReader
  ) {}

  @Get('metrics')
  @Header('Cache-Control', 'private, no-store')
  metrics(@Query() query: MetricsQuery) {
    return this.reader.metrics(query.period)
  }

  @Get('users')
  @Header('Cache-Control', 'private, no-store')
  users(@Query() query: DirectoryQuery) {
    return this.reader.list('users', query.page)
  }

  @Get('workspaces')
  @Header('Cache-Control', 'private, no-store')
  workspaces(@Query() query: DirectoryQuery) {
    return this.reader.list('workspaces', query.page)
  }
}
