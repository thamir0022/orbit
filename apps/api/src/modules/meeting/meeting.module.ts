import { Module } from '@nestjs/common'
import { MEETING_ADMISSION_LIMIT } from './application/meeting-admission-limit.port'
import {
  MEETING_WINDOW,
  MeetingWindowSchema,
  MongoMeetingAdmissionLimit,
} from './infrastructure/persistence/meeting-admission-limit'
import { DocumentModule } from '../document/document.module'
import { RealtimeModule } from '../realtime/realtime.module'
import { MeetingChangeListener } from './infrastructure/meeting-change.listener'
import { MongooseModule } from '@nestjs/mongoose'
import { AuthenticationModule } from '../authentication/authentication.module'
import { SprintModule } from '../sprint/sprint.module'
import { TeamModule } from '../team/team.module'
import { UserModule } from '../user/user.module'
import { WorkspaceModule } from '../workspace/workspace.module'
import { MEETING_ISSUANCE } from './application/meeting-issuance.port'
import { MEETING_REPOSITORY } from './application/meeting-repository.port'
import { MeetingService } from './application/meeting.service'
import { MeetingAccessRevocation } from './infrastructure/media/meeting-access-revocation'
import { MeetingGrantRegistry } from './infrastructure/media/meeting-grant.registry'
import {
  MeetingGrantModel,
  MeetingGrantSchema,
} from './infrastructure/media/meeting-grant.schema'
import { MeetingMediaModule } from './infrastructure/media/meeting-media.module'
import {
  MEETING_MODEL,
  MeetingSchema,
  MongoMeetingRepository,
} from './infrastructure/persistence/meeting.repository'
import { MeetingController } from './presentation/meeting.controller'

/** Wires sprint meeting permissions, persistence, media admission and access revocation. */
@Module({
  imports: [
    AuthenticationModule,
    DocumentModule,
    SprintModule,
    TeamModule,
    UserModule,
    WorkspaceModule,
    MeetingMediaModule,
    RealtimeModule,
    MongooseModule.forFeature([
      { name: MEETING_WINDOW, schema: MeetingWindowSchema },
      { name: MEETING_MODEL, schema: MeetingSchema },
      { name: MeetingGrantModel.name, schema: MeetingGrantSchema },
    ]),
  ],
  providers: [
    { provide: MEETING_ADMISSION_LIMIT, useClass: MongoMeetingAdmissionLimit },
    MeetingService,
    MeetingChangeListener,
    { provide: MEETING_REPOSITORY, useClass: MongoMeetingRepository },
    { provide: MEETING_ISSUANCE, useClass: MeetingGrantRegistry },
    MeetingAccessRevocation,
  ],
  controllers: [MeetingController],
})
export class MeetingModule {}
