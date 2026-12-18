import { Controller, Get, Inject } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import type { AuthContext } from '@/shared/domain/types'
import {
  GET_WORKSPACE_BILLING,
  type GetWorkspaceBilling,
} from '../../application/get-workspace-billing'

/** Serves read-only billing settings for the workspace in the access token. */
@ApiTags('Workspace billing')
@Controller('billing/overview')
export class WorkspaceBillingController {
  constructor(
    @Inject(GET_WORKSPACE_BILLING) private readonly billing: GetWorkspaceBilling
  ) {}

  @Get()
  get(@CurrentAuth() auth: AuthContext) {
    return this.billing.execute(auth.workspaceId, auth.userId)
  }
}
