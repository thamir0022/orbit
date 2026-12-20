import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common'
import { ApiProperty, ApiTags } from '@nestjs/swagger'
import { IsIn } from 'class-validator'
import type { AuthContext } from '@/shared/domain/types'
import { CurrentAuth } from '@/shared/presentation/decorators/current-auth.decorator'
import { MeetingService } from '../application/meeting.service'
import { ceremonies, type Ceremony } from '../domain/meeting'

class StartMeetingRequest {
  @ApiProperty({ enum: [...ceremonies] })
  @IsIn(ceremonies)
  ceremony!: Ceremony
}

/** Sprint meetings are located by team key within the authenticated workspace. */
@ApiTags('Meetings')
@Controller('teams/:teamKey')
export class MeetingController {
  constructor(private readonly meetings: MeetingService) {}

  @Get('sprints/:sprintId/meetings')
  list(
    @CurrentAuth() actor: AuthContext,
    @Param('teamKey') teamKey: string,
    @Param('sprintId', ParseUUIDPipe) sprintId: string
  ) {
    return this.meetings.list(actor, teamKey, sprintId)
  }

  @Post('sprints/:sprintId/meetings')
  start(
    @CurrentAuth() actor: AuthContext,
    @Param('teamKey') teamKey: string,
    @Param('sprintId', ParseUUIDPipe) sprintId: string,
    @Body() body: StartMeetingRequest
  ) {
    return this.meetings.start(actor, teamKey, sprintId, body.ceremony)
  }

  @Get('meetings/:id')
  get(
    @CurrentAuth() actor: AuthContext,
    @Param('teamKey') teamKey: string,
    @Param('id', ParseUUIDPipe) id: string
  ) {
    return this.meetings.get(actor, teamKey, id)
  }

  @Post('meetings/:id/join')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  join(
    @CurrentAuth() actor: AuthContext,
    @Param('teamKey') teamKey: string,
    @Param('id', ParseUUIDPipe) id: string
  ) {
    return this.meetings.join(actor, teamKey, id)
  }

  @Post('meetings/:id/end')
  @HttpCode(200)
  end(
    @CurrentAuth() actor: AuthContext,
    @Param('teamKey') teamKey: string,
    @Param('id', ParseUUIDPipe) id: string
  ) {
    return this.meetings.end(actor, teamKey, id)
  }

  /** Links the facilitator's outcome document under its existing access rules. */
  @Put('meetings/:id/outcome/:documentId')
  linkOutcome(
    @CurrentAuth() actor: AuthContext,
    @Param('teamKey') teamKey: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string
  ) {
    return this.meetings.linkOutcome(actor, teamKey, id, documentId)
  }
}
