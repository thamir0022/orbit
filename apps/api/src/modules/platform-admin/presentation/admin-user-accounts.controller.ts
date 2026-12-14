import {
  applyDecorators,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Res,
  UseGuards,
} from '@nestjs/common'
import { Transform } from 'class-transformer'
import type { Response } from 'express'
import { clearAuthCookies } from '@/modules/authentication/presentation/clear-auth-cookies'
import type { AuthContext } from '@/shared/domain/types'
import {
  APP_CONFIG,
  type IAppConfig,
} from '@/shared/infrastructure/interfaces/app.config.interface'
import { IsIn, IsString, Length, ValidateIf } from 'class-validator'
import { PlatformAdminGuard } from '@/modules/subscription/presentation/guards/platform-admin.guard'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import {
  AdminUserAccounts,
  type AdminProfileChanges,
} from '../application/admin-user-accounts'
import type { DirectoryStatus } from '../application/dashboard-reader'

/** Validates a supplied name using the profile's existing length bounds. */
function OptionalName() {
  return applyDecorators(
    ValidateIf((_object, value: unknown) => value !== undefined),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value
    ),
    IsString(),
    Length(2, 50)
  )
}

/** Limits an admin edit to names and the two live directory statuses. */
export class AdminProfileDto implements AdminProfileChanges {
  @OptionalName() firstName?: string
  @OptionalName() lastName?: string
  @OptionalName() displayName?: string
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn(['active', 'suspended'])
  status?: DirectoryStatus
}

/** Provides account edits and device sessions for authenticated platform administrators. */
@Controller('platform-admin/users')
@UseGuards(PlatformAdminGuard)
export class AdminUserAccountsController {
  constructor(
    private readonly accounts: AdminUserAccounts,
    @Inject(APP_CONFIG)
    private readonly config: Pick<IAppConfig, 'isProduction'>
  ) {}

  /** Updates the selected account using the authenticated administrator as actor. */
  @Patch(':id')
  @Header('Cache-Control', 'private, no-store')
  update(
    @CurrentAuth('userId') actorId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() changes: AdminProfileDto
  ) {
    return this.accounts.update(actorId, id, changes)
  }

  /** Returns the selected user's signed-in devices. */
  @Get(':id/sessions')
  @Header('Cache-Control', 'private, no-store')
  sessions(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAuth('sessionId') sid: string
  ) {
    return this.accounts.sessions(id, sid)
  }

  /** Revokes the selected device or all devices and expires this browser's cookies if affected. */
  @Delete([':id/sessions', ':id/sessions/:publicId'])
  @Header('Cache-Control', 'private, no-store')
  async revokeSessions(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAuth() actor: AuthContext,
    @Res({ passthrough: true }) response: Response,
    @Param('publicId', new ParseUUIDPipe({ optional: true })) publicId?: string
  ) {
    const result = await this.accounts.revokeSessions(id, actor, publicId)
    if (result.currentSessionRevoked)
      clearAuthCookies(response, this.config.isProduction)
    return result
  }
}
