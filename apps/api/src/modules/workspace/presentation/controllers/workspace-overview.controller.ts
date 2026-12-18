import { Controller, Get, Inject, Query } from '@nestjs/common'
import { ApiPropertyOptional, ApiTags } from '@nestjs/swagger'
import { IsIn } from 'class-validator'
import { Type } from 'class-transformer'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import type { AuthContext } from '@/shared/domain/types'
import {
  GET_WORKSPACE_OVERVIEW,
  type GetWorkspaceOverview,
} from '../../application/usecases/get-workspace-overview.usecase'

class OverviewQuery {
  @ApiPropertyOptional({ enum: [7, 30, 90], default: 30 })
  @Type(() => Number)
  @IsIn([7, 30, 90])
  days = 30
}

/** Reads the overview for the workspace selected by the authenticated session. */
@ApiTags('Workspaces')
@Controller('workspaces/overview')
export class WorkspaceOverviewController {
  constructor(
    @Inject(GET_WORKSPACE_OVERVIEW)
    private readonly overview: GetWorkspaceOverview
  ) {}

  /** Uses the authenticated workspace and a validated chart window. */
  @Get()
  get(@CurrentAuth() auth: AuthContext, @Query() query: OverviewQuery) {
    return this.overview.execute(auth.workspaceId, auth.userId, query.days)
  }
}
