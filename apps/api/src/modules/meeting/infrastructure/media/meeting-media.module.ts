import { Module } from '@nestjs/common'
import { AppConfigService } from '@/shared/infrastructure/config/services/config.service'
import { MEETING_MEDIA } from '../../application/meeting-media.port'
import { LiveKitMeetingMedia } from './livekit-meeting-media'

/** Binds conferencing infrastructure without exposing credentials to application use cases. */
@Module({
  providers: [
    {
      provide: MEETING_MEDIA,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) =>
        new LiveKitMeetingMedia(config.meetingMedia),
    },
  ],
  exports: [MEETING_MEDIA],
})
export class MeetingMediaModule {}
