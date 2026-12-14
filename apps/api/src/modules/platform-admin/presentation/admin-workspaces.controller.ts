import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsIn, IsString, Length, ValidateIf } from 'class-validator'
import { PlatformAdminGuard } from '@/modules/subscription/presentation/guards/platform-admin.guard'
import { WorkspaceNotFoundException } from '@/modules/workspace/domain/exceptions/workspace.exception'
import {
  ADMIN_WORKSPACES,
  type AdminWorkspaceChanges,
  type AdminWorkspaces,
} from '../application/admin-workspaces'
import type { DirectoryStatus } from '../application/dashboard-reader'
import { DirectoryPageDto } from './directory.query'

/** Accepts the workspace name and lifecycle changes supported by the directory. */
export class AdminWorkspaceChangesDto implements AdminWorkspaceChanges {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value
  )
  @IsString()
  @Length(2, 20)
  name?: string

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn(['active', 'suspended'])
  status?: DirectoryStatus
}

/** Serves workspace profiles and memberships to authorized platform administrators. */
@Controller('platform-admin/workspaces')
@UseGuards(PlatformAdminGuard)
export class AdminWorkspacesController {
  constructor(
    @Inject(ADMIN_WORKSPACES) private readonly store: AdminWorkspaces
  ) {}

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async details(@Param('id', ParseUUIDPipe) id: string) {
    const workspace = await this.store.workspaceDetails(id)
    if (!workspace) throw new WorkspaceNotFoundException()
    return workspace
  }

  @Patch(':id')
  @Header('Cache-Control', 'private, no-store')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() changes: AdminWorkspaceChangesDto
  ) {
    if (changes.name === undefined && changes.status === undefined)
      throw new BadRequestException('Choose a field to update.')
    const workspace = await this.store.updateWorkspace(id, changes)
    if (!workspace) throw new WorkspaceNotFoundException()
    return workspace
  }

  @Get(':id/members')
  @Header('Cache-Control', 'private, no-store')
  async members(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DirectoryPageDto
  ) {
    const members = await this.store.workspaceMembers(id, query.page)
    if (!members) throw new WorkspaceNotFoundException()
    return members
  }
}
